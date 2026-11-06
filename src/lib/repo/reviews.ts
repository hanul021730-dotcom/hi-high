import "server-only";
// Reviews 탭 → 홈 후기 띠 · 운영진 후기 관리. 지우지 않고 hidden으로 내린다(되살리기 가능).
import { randomBytes } from "node:crypto";
import { cache } from "react";
import { TAGS } from "@/lib/cache";
import { isSheetsConfigured } from "@/lib/env";
import { nowKST, todayKST } from "@/lib/format";
import { addTab, appendRow, hasTab, readTabs, updateCells, type SheetRow } from "@/lib/google/sheets";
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
  return { id: r.id, createdAt: r.created_at, dept: r.dept, name: r.name, term: r.term, body: r.body, hidden: r.hidden };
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

const COLUMNS = ["id", "created_at", "dept", "name", "term", "body", "hidden"];

const byNewest = (a: Review, b: Review) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id);

/** 홈 후기 띠: 숨기지 않은 후기, 최신순. */
export const getPublicReviews = cache(async (): Promise<Review[]> => {
  const { items } = await readAll({ cached: true });
  return items.filter((r) => !r.hidden).sort(byNewest);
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
  const header = tabs[REVIEW_TAB]?.header ?? [];
  for (const col of COLUMNS) {
    if (!header.includes(col)) return { ok: false, code: "UPSTREAM", message: `${REVIEW_TAB} 탭에 '${col}' 열이 없어요.` };
  }
  const id = `R-${todayKST().replace(/-/g, "")}-${randomBytes(2).toString("hex")}`;
  await appendRow(REVIEW_TAB, header, { id, created_at: nowKST(), dept: input.dept, name: input.name, term: String(input.term), body: input.body, hidden: "FALSE" });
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
