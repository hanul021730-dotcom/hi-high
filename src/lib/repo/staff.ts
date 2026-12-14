import "server-only";
// Staff · History 탭 (FN-P07, FN-P08) + 운영진 임원진 관리(FN-A16)
import { cache } from "react";
import { TAGS } from "@/lib/cache";
import { isSheetsConfigured } from "@/lib/env";
import { addHeaderColumns, addTab, appendRow, appendRows, deleteRow, hasTab, readTabs, updateCells } from "@/lib/google/sheets";
import { HistoryRowSchema, nextStaffId, STAFF_COLUMNS, STAFF_TAB, StaffRowSchema, type HistoryItem, type Staff, type StaffAdminItem, type StaffBulkInput, type StaffSaveInput } from "@/lib/schemas/others";
import { seedHistory, seedStaff } from "@/lib/seed";
import { matchStaffBulkRows } from "@/lib/staff-bulk";
import { getSiteConfig } from "./config";

/** 현재 기수(current_term)와 역대 운영진. active=TRUE만. */
export const getStaff = cache(async (): Promise<{ current: Staff[]; past: Record<number, Staff[]>; currentTerm: number }> => {
  const config = await getSiteConfig();
  let all: Staff[];
  if (!isSheetsConfigured()) {
    all = seedStaff;
  } else {
    const tabs = await readTabs(["Staff"], { tags: [TAGS.staff] });
    all = [];
    for (const row of tabs["Staff"]?.rows ?? []) {
      const parsed = StaffRowSchema.safeParse(row.cells);
      if (!parsed.success) {
        console.warn("[repo:staff] invalid row", { row: row.rowNumber, id: row.cells["id"], issues: parsed.error.issues.map((i) => i.path.join(".")) });
        continue;
      }
      const r = parsed.data;
      if (!r.active) continue;
      all.push({ id: r.id, term: r.term, name: r.name, role: r.role, dept: r.dept, photoFileId: r.photo_file_id || null, intro: r.intro, order: r.order ?? 999 });
    }
  }
  const currentTerm = config.current_term || Math.max(0, ...all.map((s) => s.term));
  const sorted = [...all].sort((a, b) => a.order - b.order);
  const past: Record<number, Staff[]> = {};
  for (const s of sorted) {
    if (s.term === currentTerm) continue;
    (past[s.term] ??= []).push(s);
  }
  return { current: sorted.filter((s) => s.term === currentTerm), past, currentTerm };
});

/** 연혁(연도 내림차순, 같은 해는 order · month 순). */
export const getHistory = cache(async (): Promise<HistoryItem[]> => {
  let items: HistoryItem[];
  if (!isSheetsConfigured()) {
    items = seedHistory;
  } else {
    const tabs = await readTabs(["History"], { tags: [TAGS.history] });
    items = [];
    for (const row of tabs["History"]?.rows ?? []) {
      const parsed = HistoryRowSchema.safeParse(row.cells);
      if (!parsed.success) {
        console.warn("[repo:history] invalid row", { row: row.rowNumber, id: row.cells["id"] });
        continue;
      }
      const r = parsed.data;
      items.push({ id: r.id, year: r.year, month: r.month ?? null, title: r.title, description: r.description, order: r.order ?? 999 });
    }
  }
  return [...items].sort((a, b) => b.year - a.year || a.order - b.order || (a.month ?? 0) - (b.month ?? 0));
});

/* ── 운영진 임원진 관리(FN-A16 · SCR-A12) ── */
type WriteResult<T = { id: string }> = { ok: true; data: T } | { ok: false; code: "NOT_FOUND" | "UPSTREAM"; message: string };
const NOT_CONNECTED = { ok: false as const, code: "UPSTREAM" as const, message: "시트가 연결되지 않아 저장할 수 없어요." };
const CHANGED = { ok: false as const, code: "NOT_FOUND" as const, message: "시트가 바뀌었어요. 새로고침 후 다시 시도해 주세요." };

type AdminSheet = { header: string[]; items: StaffAdminItem[]; rowById: Map<string, number>; invalid: number; ids: string[] };
async function readForAdmin(): Promise<AdminSheet> {
  const tab = (await readTabs([STAFF_TAB]))[STAFF_TAB];
  const items: StaffAdminItem[] = [];
  const rowById = new Map<string, number>();
  const ids: string[] = [];
  let invalid = 0;
  for (const row of tab?.rows ?? []) {
    const rawId = (row.cells["id"] ?? "").trim();
    if (!rawId && !(row.cells["name"] ?? "").trim()) continue; // 빈 줄
    if (rawId) ids.push(rawId);
    const parsed = StaffRowSchema.safeParse(row.cells);
    if (!parsed.success || rowById.has(parsed.data.id)) {
      invalid++;
      continue;
    }
    const r = parsed.data;
    rowById.set(r.id, row.rowNumber);
    items.push({ id: r.id, term: r.term, name: r.name, role: r.role, dept: r.dept, photoFileId: r.photo_file_id || null, intro: r.intro, order: r.order ?? 999, active: r.active });
  }
  return { header: tab?.header ?? [], items, rowById, invalid, ids };
}

/** 운영진 목록: 숨긴 사람까지. invalid = 읽지 못한 줄 수(시트에서 고쳐야 함). */
export async function listStaffForAdmin(): Promise<{ items: StaffAdminItem[]; invalid: number; currentTerm: number }> {
  const config = await getSiteConfig();
  const sheet = isSheetsConfigured() ? await readForAdmin() : { items: seedStaff.map((s) => ({ ...s, active: true })), invalid: 0 };
  const items = [...sheet.items].sort((a, b) => b.term - a.term || a.order - b.order);
  return { items, invalid: sheet.invalid, currentTerm: config.current_term || Math.max(0, ...items.map((s) => s.term)) };
}

async function openForWrite(): Promise<AdminSheet> {
  if (!(await hasTab(STAFF_TAB))) await addTab(STAFF_TAB, STAFF_COLUMNS);
  const sheet = await readForAdmin();
  sheet.header = await addHeaderColumns(STAFF_TAB, sheet.header, STAFF_COLUMNS);
  return sheet;
}
const bool = (v: boolean) => (v ? "TRUE" : "FALSE");

/** 추가(id 없음) 또는 수정. 추가할 때 순서를 비우면 그 기수 맨 뒤. 공통 부서는 시트에 '공통'으로 적는다. */
export async function saveStaff(input: StaffSaveInput): Promise<WriteResult> {
  if (!isSheetsConfigured()) return NOT_CONNECTED;
  const sheet = await openForWrite();
  const fields: Record<string, string> = {
    term: String(input.term),
    name: input.name,
    role: input.role,
    dept: input.dept,
    photo_file_id: input.photo,
    intro: input.intro,
    active: bool(input.active),
  };
  if (input.id) {
    const rowNumber = sheet.rowById.get(input.id);
    if (!rowNumber) return CHANGED;
    if (input.order !== undefined) fields.order = String(input.order);
    await updateCells({ [STAFF_TAB]: sheet.header }, Object.entries(fields).map(([column, value]) => ({ tab: STAFF_TAB, rowNumber, column, value })));
    return { ok: true, data: { id: input.id } };
  }
  const id = nextStaffId(input.term, sheet.ids);
  const lastOrder = sheet.items.filter((s) => s.term === input.term).reduce((max, s) => (s.order < 999 && s.order > max ? s.order : max), 0);
  await appendRow(STAFF_TAB, sheet.header, { id, ...fields, order: String(input.order ?? lastOrder + 1) });
  return { ok: true, data: { id } };
}

/**
 * 한 기수 임원진을 한 번에(BL-57): 이름이 있는 줄만 처리한다. id가 있으면 바뀐 칸만 수정, 없으면 새로 추가(공개).
 * 이름을 지운 줄은 건드리지 않는다(삭제는 목록의 [삭제]로). 탭은 한 번만 읽고 쓰기 직전 id로 행을 찾는다.
 */
export async function saveStaffBulk(input: StaffBulkInput): Promise<{ ok: true; data: { added: number; updated: number } } | { ok: false; code: "NOT_FOUND" | "UPSTREAM"; message: string }> {
  if (!isSheetsConfigured()) return NOT_CONNECTED;
  const sheet = await openForWrite();
  const ids = [...sheet.ids];
  const updates: Parameters<typeof updateCells>[1] = [];
  const appends: Record<string, string>[] = [];
  let updated = 0;
  // 2026-12-14: 같은 기수 · 직책 · 이름이 이미 있으면 id가 없어도 그 사람을 수정한다(여러 번 저장 눌러 3줄씩 생기던 것 막기)
  for (const { row, id: matchedId } of matchStaffBulkRows(input.term, input.rows, sheet.items)) {
    const fields: Record<string, string> = { name: row.name, role: row.role, dept: row.dept, intro: row.intro, photo_file_id: row.photo };
    if (matchedId) {
      const rowNumber = sheet.rowById.get(matchedId);
      const before = sheet.items.find((s) => s.id === matchedId);
      if (!rowNumber || !before) return CHANGED;
      const prev: Record<string, string> = { name: before.name, role: before.role, dept: before.dept || "공통", intro: before.intro, photo_file_id: before.photoFileId ?? "" };
      const changed = Object.entries(fields).filter(([k, v]) => (prev[k] ?? "") !== v);
      if (changed.length) updated += 1;
      for (const [column, value] of changed) updates.push({ tab: STAFF_TAB, rowNumber, column, value });
      continue;
    }
    const id = nextStaffId(input.term, ids);
    ids.push(id);
    appends.push({ id, term: String(input.term), ...fields, order: String(row.order), active: "TRUE" });
  }
  if (updates.length) await updateCells({ [STAFF_TAB]: sheet.header }, updates);
  if (appends.length) await appendRows(STAFF_TAB, sheet.header, appends);
  return { ok: true, data: { added: appends.length, updated } };
}

/** 공개 화면 표시 · 숨김(행은 그대로). */
export async function setStaffActive(id: string, active: boolean): Promise<WriteResult> {
  if (!isSheetsConfigured()) return NOT_CONNECTED;
  const sheet = await readForAdmin();
  const rowNumber = sheet.rowById.get(id);
  if (!rowNumber) return CHANGED;
  await updateCells({ [STAFF_TAB]: sheet.header }, [{ tab: STAFF_TAB, rowNumber, column: "active", value: bool(active) }]);
  return { ok: true, data: { id } };
}

/** 시트에서 행을 지운다(되돌릴 수 없음 — 시트 버전 기록으로만 복구). 잠깐 내리려면 setStaffActive. */
export async function deleteStaff(id: string): Promise<WriteResult> {
  if (!isSheetsConfigured()) return NOT_CONNECTED;
  const sheet = await readForAdmin();
  const rowNumber = sheet.rowById.get(id);
  if (!rowNumber) return CHANGED;
  await deleteRow(STAFF_TAB, rowNumber);
  return { ok: true, data: { id } };
}
