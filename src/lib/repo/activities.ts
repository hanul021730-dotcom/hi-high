import "server-only";
// Activities 탭 → 활동 목록 · 상세 · 검수 (DSGN-03 §1, FN-P09 · P10 · A03 · A04)
import { cache } from "react";
import { TAGS } from "@/lib/cache";
import { isSheetsConfigured } from "@/lib/env";
import { nowKST } from "@/lib/format";
import { readTabs, updateCells, type SheetRow } from "@/lib/google/sheets";
import { ActivityRowSchema, type ActivityDetail, type ActivitySummary, type AdminActivity, type SetInstagramUrlInput, type SetPublishedInput } from "@/lib/schemas/activity";
import type { Dept } from "@/lib/schemas/common";
import { seedActivities } from "@/lib/seed";

const TAB = "Activities";
export const PAGE_SIZE = 12;

function toAdmin(row: SheetRow): AdminActivity | null {
  const parsed = ActivityRowSchema.safeParse(row.cells);
  if (!parsed.success) {
    console.warn("[repo:activities] invalid row", { row: row.rowNumber, id: row.cells["id"], issues: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) });
    return null;
  }
  const r = parsed.data;
  return {
    id: r.id,
    dept: r.dept,
    type: r.type,
    title: r.title,
    date: r.date,
    author: r.author,
    folderId: r.folder_id,
    coverFileName: r.cover_file_name || null,
    coverFileId: null, // 대표 사진은 images repo의 withCovers()가 폴더에서 고른다
    instagramUrl: r.instagram_url || null,
    participants: r.participants ?? null,
    body: r.body,
    folderUrl: r.folder_url,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    source: r.source,
    published: r.published,
    deleted: r.deleted,
    note: r.note,
  };
}

async function readAll(opts: { cached: boolean }): Promise<{ items: AdminActivity[]; header: string[]; rowById: Map<string, number> }> {
  if (!isSheetsConfigured()) {
    return { items: seedActivities, header: [], rowById: new Map() };
  }
  const tabs = await readTabs([TAB], opts.cached ? { tags: [TAGS.activities] } : {});
  const tab = tabs[TAB] ?? { header: [], rows: [] };
  const items: AdminActivity[] = [];
  const rowById = new Map<string, number>();
  for (const row of tab.rows) {
    const a = toAdmin(row);
    if (!a) continue;
    if (rowById.has(a.id)) {
      console.warn("[repo:activities] duplicate id, keeping first", { id: a.id, row: row.rowNumber });
      continue;
    }
    rowById.set(a.id, row.rowNumber);
    items.push(a);
  }
  return { items, header: tab.header, rowById };
}

const readPublished = cache(async (): Promise<AdminActivity[]> => {
  const { items } = await readAll({ cached: true });
  return items.filter((a) => a.published && !a.deleted).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
});

const summary = (a: AdminActivity): ActivitySummary => ({ id: a.id, dept: a.dept, type: a.type, title: a.title, date: a.date, author: a.author, folderId: a.folderId, coverFileName: a.coverFileName, coverFileId: a.coverFileId, instagramUrl: a.instagramUrl });

/** 공개 활동 목록(최신순). 부서 · 연도 필터, 12건/페이지. */
export async function getPublishedActivities(params: { dept?: Dept; year?: number; page?: number } = {}): Promise<{ items: ActivitySummary[]; total: number; years: number[]; page: number; pageCount: number }> {
  const all = await readPublished();
  const years = [...new Set(all.map((a) => Number(a.date.slice(0, 4))))].sort((a, b) => b - a);
  const filtered = all.filter((a) => (!params.dept || a.dept === params.dept) && (!params.year || a.date.startsWith(String(params.year))));
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, params.page ?? 1), pageCount);
  return { items: filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(summary), total: filtered.length, years, page, pageCount };
}

/** 공개 활동 상세. 비공개 · 삭제 · 없음은 null. */
export async function getPublishedActivity(id: string): Promise<ActivityDetail | null> {
  const a = (await readPublished()).find((x) => x.id === id);
  if (!a) return null;
  return { ...summary(a), participants: a.participants, body: a.body };
}

/** 갤러리용: 최신 공개 활동 N건(FN-P18). 사진은 repo/gallery.ts가 붙인다. */
export async function getRecentPublishedActivities(limit: number): Promise<ActivitySummary[]> {
  return (await readPublished()).slice(0, Math.max(0, limit)).map(summary);
}

/** 같은 부서의 다른 공개 활동(최신순, 자신 제외) — 상세 하단 "다른 활동" (FN-P10). */
export async function getRelatedActivities(id: string, dept: Dept, limit = 3): Promise<ActivitySummary[]> {
  return (await readPublished())
    .filter((a) => a.id !== id && a.dept === dept)
    .slice(0, limit)
    .map(summary);
}

export async function getActivityStats(): Promise<{ publishedCount: number }> {
  return { publishedCount: (await readPublished()).length };
}

/** 운영진 검수 목록(캐시 없음). */
export async function listActivitiesForAdmin(params: { tab: "pending" | "published" | "deleted"; dept?: Dept }): Promise<{ items: AdminActivity[]; counts: { pending: number; published: number; deleted: number } }> {
  const { items } = await readAll({ cached: false });
  const counts = {
    pending: items.filter((a) => !a.published && !a.deleted).length,
    published: items.filter((a) => a.published && !a.deleted).length,
    deleted: items.filter((a) => a.deleted).length,
  };
  const picked = items
    .filter((a) => (params.tab === "deleted" ? a.deleted : params.tab === "published" ? a.published && !a.deleted : !a.published && !a.deleted))
    .filter((a) => !params.dept || a.dept === params.dept)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.date.localeCompare(a.date));
  return { items: picked, counts };
}

/** 공개 전환. 쓰기 직전에 id로 행을 다시 찾는다(행 번호 캐시 금지). */
export async function setActivityPublished(input: SetPublishedInput): Promise<{ ok: true; data: { id: string; published: boolean } } | { ok: false; code: "NOT_FOUND" | "UPSTREAM"; message: string }> {
  if (!isSheetsConfigured()) return { ok: false, code: "UPSTREAM", message: "시트가 연결되지 않아 저장할 수 없어요." };
  const { header, rowById } = await readAll({ cached: false });
  const rowNumber = rowById.get(input.id);
  if (!rowNumber) return { ok: false, code: "NOT_FOUND", message: "시트가 바뀌었어요. 새로고침 후 다시 시도해 주세요." };
  await updateCells({ [TAB]: header }, [
    { tab: TAB, rowNumber, column: "published", value: input.published ? "TRUE" : "FALSE" },
    { tab: TAB, rowNumber, column: "updated_at", value: nowKST() },
  ]);
  return { ok: true, data: { id: input.id, published: input.published } };
}

/** 인스타그램 링크 저장(FN-P18). 빈 값은 지우기. 쓰기 직전에 id로 행을 다시 찾는다. */
export async function setActivityInstagramUrl(input: SetInstagramUrlInput): Promise<{ ok: true; data: { id: string; instagramUrl: string | null } } | { ok: false; code: "NOT_FOUND" | "UPSTREAM"; message: string }> {
  if (!isSheetsConfigured()) return { ok: false, code: "UPSTREAM", message: "시트가 연결되지 않아 저장할 수 없어요." };
  const { header, rowById } = await readAll({ cached: false });
  if (!header.includes("instagram_url")) return { ok: false, code: "UPSTREAM", message: "Activities 탭에 'instagram_url' 열이 없어요. 시트 헤더에 열을 추가해 주세요." };
  const rowNumber = rowById.get(input.id);
  if (!rowNumber) return { ok: false, code: "NOT_FOUND", message: "시트가 바뀌었어요. 새로고침 후 다시 시도해 주세요." };
  await updateCells({ [TAB]: header }, [
    { tab: TAB, rowNumber, column: "instagram_url", value: input.instagramUrl },
    { tab: TAB, rowNumber, column: "updated_at", value: nowKST() },
  ]);
  return { ok: true, data: { id: input.id, instagramUrl: input.instagramUrl || null } };
}

/** 이미지 중계 허용 목록: 공개 활동 폴더 ID 집합 (images repo가 파일 → 폴더 검사에 쓴다). */
export async function getPublishedFolderIds(): Promise<Set<string>> {
  return new Set((await readPublished()).map((a) => a.folderId));
}
