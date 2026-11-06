import "server-only";
// Notices 탭 → 공지사항 (FN-P20 공개 읽기 · FN-A14 운영진 쓰기). 공개 읽기는 600초 · 태그 notices.
// 지우지 않고 hidden으로 내린다(되살리기 가능). 쓰기 직전에 id로 행을 다시 찾는다.
import { randomBytes } from "node:crypto";
import { cache } from "react";
import { TAGS } from "@/lib/cache";
import { isSheetsConfigured } from "@/lib/env";
import { nowKST, todayKST } from "@/lib/format";
import { addTab, appendRow, hasTab, readTabs, updateCells, type SheetTab } from "@/lib/google/sheets";
import { leadingDate, NOTICE_COLUMNS, NOTICE_TAB, NoticeRowSchema, sortNotices, type Notice, type NoticeSaveInput } from "@/lib/schemas/notice";
import { seedNotices } from "@/lib/seed";

type WriteResult = { ok: true; data: { id: string } } | { ok: false; code: "NOT_FOUND" | "UPSTREAM"; message: string };
const NOT_CONNECTED = { ok: false as const, code: "UPSTREAM" as const, message: "시트가 연결되지 않아 저장할 수 없어요." };
const CHANGED = { ok: false as const, code: "NOT_FOUND" as const, message: "시트가 바뀌었어요. 새로고침 후 다시 시도해 주세요." };

function parse(tab: SheetTab | undefined): { items: Notice[]; rowById: Map<string, number> } {
  const items: Notice[] = [];
  const rowById = new Map<string, number>();
  for (const row of tab?.rows ?? []) {
    // pinned · hidden 열을 체크박스로 만들면 빈 줄에도 FALSE가 들어 있다 — id와 제목이 없으면 빈 줄로 보고 건너뛴다
    if ((row.cells["id"] ?? "").trim() === "" && (row.cells["title"] ?? "").trim() === "") continue;
    const parsed = NoticeRowSchema.safeParse(row.cells);
    if (!parsed.success) {
      console.warn("[repo:notices] invalid row", { row: row.rowNumber, id: row.cells["id"], issues: parsed.error.issues.map((i) => i.path.join(".")) });
      continue;
    }
    const r = parsed.data;
    if (rowById.has(r.id)) continue;
    rowById.set(r.id, row.rowNumber);
    items.push({ id: r.id, date: leadingDate(r.created_at), title: r.title, body: r.body, pinned: r.pinned, hidden: r.hidden, seq: row.rowNumber });
  }
  return { items, rowById };
}

/** 공개 목록: 내리지 않은 글, 고정 먼저 · 최신순. 탭이 아직 없거나 읽지 못하면 빈 목록(페이지가 죽지 않게). */
export const getPublicNotices = cache(async (): Promise<Notice[]> => {
  if (!isSheetsConfigured()) return sortNotices(seedNotices.filter((n) => !n.hidden));
  try {
    const tab = (await readTabs([NOTICE_TAB], { tags: [TAGS.notices] }))[NOTICE_TAB];
    return sortNotices(parse(tab).items.filter((n) => !n.hidden));
  } catch (error) {
    console.warn("[repo:notices] tab read failed (탭이 아직 없을 수 있어요)", { error: error instanceof Error ? error.message : error });
    return [];
  }
});

/** 공개 글 하나. 없거나 내린 글이면 null. */
export async function getPublicNotice(id: string): Promise<Notice | null> {
  return (await getPublicNotices()).find((n) => n.id === id) ?? null;
}

/** 운영진 목록(캐시 없음): 내린 글까지. missing = Notices 탭이 아직 없음(첫 글을 쓸 때 만든다). */
export async function listNoticesForAdmin(): Promise<{ items: Notice[]; missing: boolean }> {
  if (!isSheetsConfigured()) return { items: sortNotices(seedNotices), missing: false };
  if (!(await hasTab(NOTICE_TAB))) return { items: [], missing: true };
  const tab = (await readTabs([NOTICE_TAB]))[NOTICE_TAB];
  return { items: sortNotices(parse(tab).items), missing: false };
}

/** 새 글(id 없음) 또는 수정. 수정은 제목 · 내용 · 고정만 바꾸고 작성일은 그대로 둔다. */
export async function saveNotice(input: NoticeSaveInput): Promise<WriteResult> {
  if (!isSheetsConfigured()) return NOT_CONNECTED;
  if (!(await hasTab(NOTICE_TAB))) await addTab(NOTICE_TAB, NOTICE_COLUMNS);
  const tab = (await readTabs([NOTICE_TAB]))[NOTICE_TAB];
  const header = tab?.header ?? [];
  const missing = NOTICE_COLUMNS.filter((c) => !header.includes(c));
  if (missing.length) return { ok: false, code: "UPSTREAM", message: `${NOTICE_TAB} 탭에 열이 없어요: ${missing.join(", ")}` };
  const pinned = input.pinned ? "TRUE" : "FALSE";
  if (input.id) {
    const rowNumber = parse(tab).rowById.get(input.id);
    if (!rowNumber) return CHANGED;
    const cells: [string, string][] = [
      ["title", input.title],
      ["body", input.body],
      ["pinned", pinned],
    ];
    await updateCells({ [NOTICE_TAB]: header }, cells.map(([column, value]) => ({ tab: NOTICE_TAB, rowNumber, column, value })));
    return { ok: true, data: { id: input.id } };
  }
  const id = `NT-${todayKST().replace(/-/g, "")}-${randomBytes(2).toString("hex")}`;
  await appendRow(NOTICE_TAB, header, { id, created_at: nowKST(), title: input.title, body: input.body, pinned, hidden: "FALSE" });
  return { ok: true, data: { id } };
}

/** 내리기 · 다시 올리기. */
export async function setNoticeHidden(id: string, hidden: boolean): Promise<WriteResult> {
  if (!isSheetsConfigured()) return NOT_CONNECTED;
  if (!(await hasTab(NOTICE_TAB))) return CHANGED;
  const tab = (await readTabs([NOTICE_TAB]))[NOTICE_TAB];
  const rowNumber = parse(tab).rowById.get(id);
  if (!rowNumber || !tab) return CHANGED;
  await updateCells({ [NOTICE_TAB]: tab.header }, [{ tab: NOTICE_TAB, rowNumber, column: "hidden", value: hidden ? "TRUE" : "FALSE" }]);
  return { ok: true, data: { id } };
}
