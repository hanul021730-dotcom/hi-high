import "server-only";
// Faq 탭 → 자주 묻는 질문 (FN-P19) + 운영진 FAQ 관리(FN-A15). 공개 · 600초 · 태그 faq. published=TRUE만 order 오름차순. category(지원 · 활동 · 부서 · 기타) 칸이 없는 시트는 전부 기타로 본다.
import { cache } from "react";
import { TAGS } from "@/lib/cache";
import { isSheetsConfigured } from "@/lib/env";
import { addHeaderColumns, addTab, appendRow, appendRows, deleteRow, hasTab, readTabs, updateCells } from "@/lib/google/sheets";
import { FAQ_COLUMNS, FAQ_TAB, FaqRowSchema, isBlankFaqRow, nextFaqId, type FaqAdminItem, type FaqItem, type FaqSaveInput } from "@/lib/schemas/faq";
import { legacyFaq, seedFaq } from "@/lib/seed";

/**
 * 시트 미연결이면 예시 문항, `Faq` 탭이 아직 없으면(읽기 실패 · 헤더 없음) 기존 6문항을 그대로 보여 준다 —
 * 탭을 만들기 전에 배포돼도 /faq가 비지 않게. 탭이 있고 공개 문항이 0건이면 빈 배열(화면이 "준비 중이에요").
 */
export const getFaq = cache(async (): Promise<FaqItem[]> => {
  if (!isSheetsConfigured()) return seedFaq;
  let tab;
  try {
    tab = (await readTabs([FAQ_TAB], { tags: [TAGS.faq] }))[FAQ_TAB];
  } catch (error) {
    console.warn("[repo:faq] tab read failed, using built-in questions", { error: error instanceof Error ? error.message : error });
    return legacyFaq;
  }
  if (!tab || tab.header.length === 0) {
    console.warn("[repo:faq] Faq tab is missing, using built-in questions");
    return legacyFaq;
  }
  const items: FaqItem[] = [];
  const seen = new Set<string>();
  for (const row of tab.rows) {
    if (isBlankFaqRow(row.cells)) continue; // 체크박스만 있는 빈 줄
    const parsed = FaqRowSchema.safeParse(row.cells);
    if (!parsed.success) {
      console.warn("[repo:faq] invalid row", { row: row.rowNumber, id: row.cells["id"], issues: parsed.error.issues.map((i) => i.path.join(".")) });
      continue;
    }
    const r = parsed.data;
    if (!r.published || seen.has(r.id)) continue;
    seen.add(r.id);
    items.push({ id: r.id, category: r.category, question: r.question, answer: r.answer, order: r.order ?? 999 });
  }
  return items.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
});

// ── 운영진 FAQ 관리 (FN-A15, SCR-A11). 캐시 없이 읽고, 쓰기 직전에 id로 행을 다시 찾는다. ──

type WriteResult<T = { id: string }> = { ok: true; data: T } | { ok: false; code: "NOT_FOUND" | "CONFLICT" | "UPSTREAM"; message: string };
const NOT_CONNECTED = { ok: false as const, code: "UPSTREAM" as const, message: "시트가 연결되지 않아 저장할 수 없어요." };
const CHANGED = { ok: false as const, code: "NOT_FOUND" as const, message: "시트가 바뀌었어요. 새로고침 후 다시 시도해 주세요." };

type AdminSheet = { header: string[]; items: FaqAdminItem[]; rowById: Map<string, number>; invalid: number; ids: string[] };

async function readForAdmin(): Promise<AdminSheet> {
  const tab = (await readTabs([FAQ_TAB]))[FAQ_TAB] ?? { header: [], rows: [] };
  const items: FaqAdminItem[] = [];
  const rowById = new Map<string, number>();
  const ids: string[] = [];
  let invalid = 0;
  for (const row of tab.rows) {
    if (isBlankFaqRow(row.cells)) continue; // 체크박스만 있는 빈 줄은 문항도, 잘못된 줄도 아니다
    const rawId = (row.cells["id"] ?? "").trim();
    if (rawId) ids.push(rawId);
    const parsed = FaqRowSchema.safeParse(row.cells);
    if (!parsed.success || rowById.has(parsed.data.id)) {
      invalid++;
      continue;
    }
    const r = parsed.data;
    rowById.set(r.id, row.rowNumber);
    items.push({ id: r.id, category: r.category, question: r.question, answer: r.answer, order: r.order ?? 999, published: r.published });
  }
  return { header: tab.header, items, rowById, invalid, ids };
}

/** 운영진 목록: 숨긴 문항까지. missing = Faq 탭이 아직 없음, invalid = 읽지 못한 줄 수(시트에서 고쳐야 함). */
export async function listFaqForAdmin(): Promise<{ items: FaqAdminItem[]; missing: boolean; invalid: number }> {
  if (!isSheetsConfigured()) return { items: seedFaq.map((f) => ({ ...f, published: true })), missing: false, invalid: 0 };
  if (!(await hasTab(FAQ_TAB))) return { items: [], missing: true, invalid: 0 };
  const sheet = await readForAdmin();
  return { items: sheet.items, missing: false, invalid: sheet.invalid };
}

/** 탭이 없으면 만들고, 열(예: category)이 모자라면 헤더에 덧붙인 뒤 지금 상태를 돌려준다. */
async function openForWrite(): Promise<AdminSheet> {
  if (!(await hasTab(FAQ_TAB))) await addTab(FAQ_TAB, FAQ_COLUMNS);
  const sheet = await readForAdmin();
  sheet.header = await addHeaderColumns(FAQ_TAB, sheet.header, FAQ_COLUMNS); // 1행이 비어 있으면 헤더 전체를 쓴다
  return sheet;
}

const bool = (v: boolean) => (v ? "TRUE" : "FALSE");

/** 추가(id 없음) 또는 수정. 추가할 때 순서를 비우면 맨 뒤(가장 큰 순서 + 1). */
export async function saveFaq(input: FaqSaveInput): Promise<WriteResult> {
  if (!isSheetsConfigured()) return NOT_CONNECTED;
  const sheet = await openForWrite();
  if (input.id) {
    const rowNumber = sheet.rowById.get(input.id);
    if (!rowNumber) return CHANGED;
    const cells: [string, string][] = [
      ["category", input.category],
      ["question", input.question],
      ["answer", input.answer],
      ["published", bool(input.published)],
    ];
    if (input.order !== undefined) cells.push(["order", String(input.order)]);
    await updateCells({ [FAQ_TAB]: sheet.header }, cells.map(([column, value]) => ({ tab: FAQ_TAB, rowNumber, column, value })));
    return { ok: true, data: { id: input.id } };
  }
  const id = nextFaqId(sheet.ids);
  const lastOrder = sheet.items.reduce((max, i) => (i.order < 999 && i.order > max ? i.order : max), 0);
  await appendRow(FAQ_TAB, sheet.header, { id, question: input.question, answer: input.answer, order: String(input.order ?? lastOrder + 1), published: bool(input.published), category: input.category });
  return { ok: true, data: { id } };
}

/** 공개 · 숨김 전환(행은 그대로). */
export async function setFaqPublished(id: string, published: boolean): Promise<WriteResult> {
  if (!isSheetsConfigured()) return NOT_CONNECTED;
  const sheet = await readForAdmin();
  const rowNumber = sheet.rowById.get(id);
  if (!rowNumber) return CHANGED;
  await updateCells({ [FAQ_TAB]: sheet.header }, [{ tab: FAQ_TAB, rowNumber, column: "published", value: bool(published) }]);
  return { ok: true, data: { id } };
}

/** 문항을 시트에서 지운다(되돌릴 수 없음 — 시트의 버전 기록으로만 복구). 잠깐 내리려면 setFaqPublished. */
export async function deleteFaq(id: string): Promise<WriteResult> {
  if (!isSheetsConfigured()) return NOT_CONNECTED;
  const sheet = await readForAdmin();
  const rowNumber = sheet.rowById.get(id);
  if (!rowNumber) return CHANGED;
  await deleteRow(FAQ_TAB, rowNumber);
  return { ok: true, data: { id } };
}

/**
 * 기본 문항(내장 31문항)을 시트에 한 번에 넣는다. 문항이 하나도 없을 때만 — 이미 있으면 덮어쓰지 않는다.
 * 답변을 못 받은 문항은 답변이 "."이고, 운영진이 화면에서 채운다.
 */
export async function importDefaultFaq(): Promise<WriteResult<{ count: number }>> {
  if (!isSheetsConfigured()) return NOT_CONNECTED;
  const sheet = await openForWrite();
  if (sheet.ids.length > 0) return { ok: false, code: "CONFLICT", message: "이미 문항이 있어서 기본 문항을 넣지 않았어요. 필요한 문항만 ‘질문 추가’로 넣어 주세요." };
  await appendRows(
    FAQ_TAB,
    sheet.header,
    seedFaq.map((f) => ({ id: f.id, question: f.question, answer: f.answer, order: String(f.order), published: "TRUE", category: f.category })),
  );
  return { ok: true, data: { count: seedFaq.length } };
}
