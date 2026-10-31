import "server-only";
// Voices 탭 → 한마디 벽 · 제출 · 운영진 관리 (FN-P16 · P17 · A09). 인증 없는 append는 appendVoice 하나뿐.
import { randomBytes } from "node:crypto";
import { cache } from "react";
import { TAGS } from "@/lib/cache";
import { isSheetsConfigured } from "@/lib/env";
import { formatShortDate, nowKST, todayKST } from "@/lib/format";
import { appendRow, readTabs, updateCells, type SheetRow } from "@/lib/google/sheets";
import { VOICE_TAB, VoiceRowSchema, type Voice, type VoiceInput, type VoiceKind, type VoiceScope } from "@/lib/schemas/voice";
import { seedVoices } from "@/lib/seed";

export const VOICE_PAGE_SIZE = 50;

function toVoice(row: SheetRow): Voice | null {
  const parsed = VoiceRowSchema.safeParse(row.cells);
  if (!parsed.success) {
    console.warn("[repo:voices] invalid row", { row: row.rowNumber, id: row.cells["id"], issues: parsed.error.issues.map((i) => i.path.join(".")) });
    return null;
  }
  const r = parsed.data;
  return { id: r.id, createdAt: r.created_at, kind: r.kind, scope: r.scope, body: r.body, hidden: r.hidden, note: r.note, month: r.month || r.created_at.slice(0, 7) };
}

async function readAll(opts: { cached: boolean }): Promise<{ items: Voice[]; header: string[]; rowById: Map<string, number> }> {
  if (!isSheetsConfigured()) return { items: seedVoices, header: [], rowById: new Map() };
  const tabs = await readTabs([VOICE_TAB], opts.cached ? { tags: [TAGS.voices] } : {});
  const tab = tabs[VOICE_TAB] ?? { header: [], rows: [] };
  const items: Voice[] = [];
  const rowById = new Map<string, number>();
  for (const row of tab.rows) {
    const v = toVoice(row);
    if (!v || rowById.has(v.id)) continue;
    rowById.set(v.id, row.rowNumber);
    items.push(v);
  }
  return { items, header: tab.header, rowById };
}

const byNewest = (a: Voice, b: Voice) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id);

const readPublic = cache(async (): Promise<Voice[]> => {
  const { items } = await readAll({ cached: true });
  return items.filter((v) => v.scope === "public" && !v.hidden).sort(byNewest);
});

/** 공개 벽: 종류 필터, 50건씩 누적([더 보기]). */
export async function getPublicVoicePage(params: { kind?: VoiceKind; page?: number } = {}): Promise<{ items: Voice[]; total: number; hasMore: boolean; page: number }> {
  const all = (await readPublic()).filter((v) => !params.kind || v.kind === params.kind);
  const page = Math.max(1, params.page ?? 1);
  const items = all.slice(0, page * VOICE_PAGE_SIZE);
  return { items, total: all.length, hasMore: items.length < all.length, page };
}

/** 한마디 추가 — 인증 없는 유일한 쓰기. 호출자가 봇 방지 · zod 검증을 마친 뒤여야 한다. 이름 · IP는 받지 않는다. */
export async function appendVoice(input: VoiceInput): Promise<{ id: string }> {
  if (!isSheetsConfigured()) throw new Error("시트가 연결되지 않아 저장할 수 없어요");
  const tabs = await readTabs([VOICE_TAB]);
  const header = tabs[VOICE_TAB]?.header ?? [];
  for (const col of ["id", "created_at", "kind", "scope", "body", "hidden", "month"]) {
    if (!header.includes(col)) throw new Error(`${VOICE_TAB} 탭에 '${col}' 열이 없어요`);
  }
  const today = todayKST();
  const id = `V-${today.replace(/-/g, "")}-${randomBytes(2).toString("hex")}`;
  await appendRow(VOICE_TAB, header, { id, created_at: nowKST(), kind: input.kind, scope: input.scope, body: input.body, hidden: "FALSE", note: "", month: today.slice(0, 7) });
  return { id };
}

/** 운영진 목록(캐시 없음): 범위 · 월 필터, 월 목록(내림차순), 선택 월의 범위별 건수. */
export async function listVoicesForAdmin(params: { scope: VoiceScope; month: string }): Promise<{ items: Voice[]; counts: Record<VoiceScope, number>; months: string[] }> {
  const { items } = await readAll({ cached: false });
  const months = [...new Set(items.map((v) => v.month))].filter(Boolean).sort((a, b) => b.localeCompare(a));
  const inMonth = items.filter((v) => v.month === params.month);
  const counts = { staff: inMonth.filter((v) => v.scope === "staff").length, public: inMonth.filter((v) => v.scope === "public").length };
  return { items: inMonth.filter((v) => v.scope === params.scope).sort(byNewest), counts, months };
}

/** [에이전트용 복사] 본문: 선택 월 · 숨김 제외 · 두 범위 모두. */
export async function buildAgentCopyText(month: string): Promise<{ text: string; count: number }> {
  const { items } = await readAll({ cached: false });
  const picked = items.filter((v) => v.month === month && !v.hidden).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return { text: picked.map((v) => `[${v.kind}] ${formatShortDate(v.createdAt.slice(0, 10))}\n${v.body}\n---`).join("\n"), count: picked.length };
}

type WriteResult = { ok: true } | { ok: false; code: "NOT_FOUND" | "UPSTREAM"; message: string };

async function updateVoiceCells(id: string, cells: Record<string, string>): Promise<WriteResult> {
  if (!isSheetsConfigured()) return { ok: false, code: "UPSTREAM", message: "시트가 연결되지 않아 저장할 수 없어요." };
  const { header, rowById } = await readAll({ cached: false });
  const rowNumber = rowById.get(id);
  if (!rowNumber) return { ok: false, code: "NOT_FOUND", message: "시트가 바뀌었어요. 새로고침 후 다시 시도해 주세요." };
  await updateCells({ [VOICE_TAB]: header }, Object.entries(cells).map(([column, value]) => ({ tab: VOICE_TAB, rowNumber, column, value })));
  return { ok: true };
}

/** 숨기기 · 되살리기 (soft hide). */
export function setVoiceHidden(id: string, hidden: boolean): Promise<WriteResult> {
  return updateVoiceCells(id, { hidden: hidden ? "TRUE" : "FALSE" });
}

/** 운영진 메모 저장(공개 안 됨). */
export function saveVoiceNote(id: string, note: string): Promise<WriteResult> {
  return updateVoiceCells(id, { note });
}
