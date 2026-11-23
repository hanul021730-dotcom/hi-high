import "server-only";
// Reviews 탭 → 홈 후기 띠(활동 후기: 봉사 · 버킷) · 운영진 후기 관리. 지우지 않고 hidden으로 내린다(되살리기 가능).
// 예전 부서 후기(kind 빈칸)는 홈에 내보내지 않는다(BL-78).
import { randomBytes } from "node:crypto";
import { cache } from "react";
import { TAGS } from "@/lib/cache";
import { isSheetsConfigured } from "@/lib/env";
import { nowKST, todayKST } from "@/lib/format";
import { addHeaderColumns, addTab, appendRow, deleteRow, hasTab, readTabs, updateCells, type SheetRow } from "@/lib/google/sheets";
import { REVIEW_TAB, ReviewRowSchema, type Review, type ReviewInput } from "@/lib/schemas/review";
import { seedReviews } from "@/lib/seed";

type WriteResult<T = undefined> = { ok: true; data: T } | { ok: false; code: "NOT_FOUND" | "UPSTREAM"; message: string };

function toReview(row: SheetRow): Review | null {
  const parsed = ReviewRowSchema.safeParse(row.cells);
  if (!parsed.success) {
    console.warn("[repo:reviews] invalid row", { row: row.rowNumber, id: row.cells["id"], issues: parsed.error.issues.map((i) => i.path.join(".")) });
    return null;
  }
  const r = parsed.data;
  return { id: r.id, createdAt: r.created_at, kind: r.kind ?? null, activity: r.activity, dept: r.dept ?? null, name: r.name, term: r.term, body: r.body, hidden: r.hidden };
}

async function readAll(opts: { cached: boolean }): Promise<{ items: Review[]; header: string[]; rowById: Map<string, number> }> {
  if (!isSheetsConfigured()) return { items: seedReviews, header: [], rowById: new Map() };
  const tabs = await readTabs([REVIEW_TAB], opts.cached ? { tags: [TAGS.reviews] } : {});
  const tab = tabs[REVIEW_TAB] ?? { header: [], rows: [] };
  const items: Review[] = [];
  const rowById = new Map<string, number>();
  for (const row of tab.rows) {
    const r = toReview(row);
    if (!r || rowById.has(r.id)) continue;
    rowById.set(r.id, row.rowNumber);
    items.push(r);
  }
  return { items, header: tab.header, rowById };
}

const COLUMNS = ["id", "created_at", "kind", "activity", "name", "term", "body", "hidden"];

const byNewest = (a: Review, b: Review) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id);

/** 홈 후기 띠: 숨기지 않은 활동 후기(봉사 · 버킷), 최신순. */
export const getPublicReviews = cache(async (): Promise<Review[]> => {
  const { items } = await readAll({ cached: true });
  return items.filter((r) => !r.hidden && r.kind).sort(byNewest);
});

/** 운영진 목록(캐시 없음): 숨긴 것까지. 시트에 Reviews 탭이 아직 없으면 빈 목록 + missing(첫 추가 때 탭을 만든다). */
export async function listReviewsForAdmin(): Promise<{ items: Review[]; missing: boolean }> {
  if (isSheetsConfigured() && !(await hasTab(REVIEW_TAB))) return { items: [], missing: true };
  const { items } = await readAll({ cached: false });
  return { items: [...items].sort(byNewest), missing: false };
}

export async function addReview(input: ReviewInput): Promise<WriteResult<{ id: string }>> {
  if (!isSheetsConfigured()) return { ok: false, code: "UPSTREAM", message: "시트가 연결되지 않아 저장할 수 없어요." };
  if (!(await hasTab(REVIEW_TAB))) await addTab(REVIEW_TAB, COLUMNS);
  const tabs = await readTabs([REVIEW_TAB]);
  let header = tabs[REVIEW_TAB]?.header ?? [];
  // 예전 탭(dept 열)에는 kind · activity 열이 없으니 오른쪽에 붙인다(헤더 이름으로 찾으므로 순서 무관)
  const missing = COLUMNS.filter((c) => !header.includes(c));
  if (missing.length) header = await addHeaderColumns(REVIEW_TAB, header, missing);
  const id = `R-${todayKST().replace(/-/g, "")}-${randomBytes(2).toString("hex")}`;
  await appendRow(REVIEW_TAB, header, { id, created_at: nowKST(), kind: input.kind, activity: input.activity, name: input.name, term: input.term ? String(input.term) : "", body: input.body, hidden: "FALSE" });
  return { ok: true, data: { id } };
}

/** 내리기 · 되살리기 (쓰기 직전에 id로 행을 다시 찾는다). */
export async function setReviewHidden(id: string, hidden: boolean): Promise<WriteResult<{ id: string }>> {
  if (!isSheetsConfigured()) return { ok: false, code: "UPSTREAM", message: "시트가 연결되지 않아 저장할 수 없어요." };
  const { header, rowById } = await readAll({ cached: false });
  const rowNumber = rowById.get(id);
  if (!rowNumber) return { ok: false, code: "NOT_FOUND", message: "시트가 바뀌었어요. 새로고침 후 다시 시도해 주세요." };
  await updateCells({ [REVIEW_TAB]: header }, [{ tab: REVIEW_TAB, rowNumber, column: "hidden", value: hidden ? "TRUE" : "FALSE" }]);
  return { ok: true, data: { id } };
}

/** 완전히 삭제(2026-11-20, 성현 요청 "되살리기 말고 그냥 삭제"): 쓰기 직전에 id로 행을 다시 찾아 시트 행을 지운다. 되돌릴 수 없다. */
export async function deleteReview(id: string): Promise<WriteResult<{ id: string }>> {
  if (!isSheetsConfigured()) return { ok: false, code: "UPSTREAM", message: "시트가 연결되지 않아 지울 수 없어요." };
  const { rowById } = await readAll({ cached: false });
  const rowNumber = rowById.get(id);
  if (!rowNumber) return { ok: false, code: "NOT_FOUND", message: "시트가 바뀌었어요. 새로고침 후 다시 시도해 주세요." };
  await deleteRow(REVIEW_TAB, rowNumber);
  return { ok: true, data: { id } };
}
