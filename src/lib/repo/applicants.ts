import "server-only";
// Applicants 탭 → 지원서 접수 · 지원자 관리 (FN-P15a · A11). 운영진 목록은 캐시 없음.
// 인증 없이 행이 추가되는 두 번째 탭 — append는 appendApplicant 하나뿐이고, 호출자가 봇 방지 · 검증 · 업로드를 마친 뒤여야 한다.
import { randomBytes } from "node:crypto";
import { isSheetsConfigured } from "@/lib/env";
import { nowKST, todayKST } from "@/lib/format";
import { deleteFile } from "@/lib/google/drive";
import { appendRow, readTabs, updateCells, type SheetRow } from "@/lib/google/sheets";
import { APPLICANT_TAB, ApplicantRowSchema, type Applicant, type ApplicantStatus } from "@/lib/schemas/applicant";
import { seedApplicants } from "@/lib/seed";

const REQUIRED = ["id", "submitted_at", "term", "name", "contact", "file_id", "file_url", "status"];
type WriteResult<T = { id: string }> = { ok: true; data: T } | { ok: false; code: "NOT_FOUND" | "UPSTREAM"; message: string };

function toApplicant(row: SheetRow): Applicant | null {
  const parsed = ApplicantRowSchema.safeParse(row.cells);
  if (!parsed.success) {
    console.warn("[repo:applicants] invalid row", { row: row.rowNumber, id: row.cells["id"], issues: parsed.error.issues.map((i) => i.path.join(".")) });
    return null;
  }
  const r = parsed.data;
  return { id: r.id, submittedAt: r.submitted_at, term: r.term, name: r.name, contact: r.contact, fileId: r.file_id, fileUrl: r.file_url, status: r.status, note: r.note, purged: !r.name && !r.contact && !r.file_url };
}

async function readAll(): Promise<{ items: Applicant[]; header: string[]; rowById: Map<string, number> } | { ok: false; code: "UPSTREAM"; message: string }> {
  if (!isSheetsConfigured()) return { items: seedApplicants, header: [], rowById: new Map() };
  const tab = (await readTabs([APPLICANT_TAB]))[APPLICANT_TAB] ?? { header: [], rows: [] };
  const missing = REQUIRED.filter((c) => !tab.header.includes(c));
  if (missing.length) return { ok: false, code: "UPSTREAM", message: `Applicants 탭에 열이 없어요: ${missing.join(", ")}` };
  const items: Applicant[] = [];
  const rowById = new Map<string, number>();
  for (const row of tab.rows) {
    const a = toApplicant(row);
    if (!a || rowById.has(a.id)) continue;
    rowById.set(a.id, row.rowNumber);
    items.push(a);
  }
  return { items, header: tab.header, rowById };
}

const byNewest = (a: Applicant, b: Applicant) => b.submittedAt.localeCompare(a.submittedAt) || b.id.localeCompare(a.id);

/** 같은 기수에 같은 연락처가 이미 있는가 (삭제 절차로 비워진 행은 제외). */
export async function hasApplicant(term: string, contact: string): Promise<boolean> {
  const sheet = await readAll();
  if ("ok" in sheet) throw new Error(sheet.message);
  return sheet.items.some((a) => a.term === term && a.contact === contact);
}

/** 접수 행 추가. id = P-YYYYMMDD-xxxx. 시트에 없는 선택 열(dept1 등)은 건너뛴다. */
export async function appendApplicant(input: { term: string; name: string; contact: string; fileId: string; fileUrl: string }): Promise<{ id: string }> {
  if (!isSheetsConfigured()) throw new Error("시트가 연결되지 않아 저장할 수 없어요");
  const sheet = await readAll();
  if ("ok" in sheet) throw new Error(sheet.message);
  const id = `P-${todayKST().replace(/-/g, "")}-${randomBytes(2).toString("hex")}`;
  await appendRow(APPLICANT_TAB, sheet.header, { id, submitted_at: nowKST(), term: input.term, name: input.name, contact: input.contact, dept1: "", file_id: input.fileId, file_url: input.fileUrl, status: "received", note: "" });
  return { id };
}

/** 운영진 목록(캐시 없음): 기수 · 상태 필터, 기수 목록(내림차순), 선택 기수의 상태별 건수. */
export async function listApplicantsForAdmin(params: { term: string; status: ApplicantStatus | "all" }): Promise<{ items: Applicant[]; counts: Record<ApplicantStatus, number>; terms: string[]; purged: number; error?: string }> {
  const sheet = await readAll();
  if ("ok" in sheet) return { items: [], counts: { received: 0, reviewed: 0, done: 0 }, terms: [], purged: 0, error: sheet.message };
  const terms = [...new Set(sheet.items.map((a) => a.term))].sort((a, b) => Number(b) - Number(a) || b.localeCompare(a));
  const inTerm = sheet.items.filter((a) => a.term === params.term);
  const counts = { received: inTerm.filter((a) => a.status === "received").length, reviewed: inTerm.filter((a) => a.status === "reviewed").length, done: inTerm.filter((a) => a.status === "done").length };
  const items = inTerm.filter((a) => params.status === "all" || a.status === params.status).sort(byNewest);
  return { items, counts, terms, purged: inTerm.filter((a) => a.purged).length };
}

/** CSV 내보내기용: 기수 전체(비워진 행 제외), 접수 순. */
export async function listApplicantsForExport(term: string): Promise<Applicant[]> {
  const sheet = await readAll();
  if ("ok" in sheet) return [];
  return sheet.items.filter((a) => a.term === term && !a.purged).sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
}

async function updateOne(id: string, column: "status" | "note", value: string): Promise<WriteResult> {
  if (!isSheetsConfigured()) return { ok: false, code: "UPSTREAM", message: "시트가 연결되지 않아 저장할 수 없어요." };
  const sheet = await readAll();
  if ("ok" in sheet) return sheet;
  const rowNumber = sheet.rowById.get(id);
  if (!rowNumber) return { ok: false, code: "NOT_FOUND", message: "시트가 바뀌었어요. 새로고침 후 다시 시도해 주세요." };
  if (!sheet.header.includes(column)) return { ok: false, code: "UPSTREAM", message: `Applicants 탭에 '${column}' 열이 없어요.` };
  await updateCells({ [APPLICANT_TAB]: sheet.header }, [{ tab: APPLICANT_TAB, rowNumber, column, value }]);
  return { ok: true, data: { id } };
}

export function setApplicantStatus(id: string, status: ApplicantStatus): Promise<WriteResult> {
  return updateOne(id, "status", status);
}
export function saveApplicantNote(id: string, note: string): Promise<WriteResult> {
  return updateOne(id, "note", note);
}

/**
 * 30일 삭제(FN-A11): 해당 기수 행의 드라이브 파일 삭제(서비스 계정 소유) → name · contact · file_url · file_id 비움. 행은 통계용으로 남긴다.
 * 파일 삭제에 실패한 행은 건너뛰고 세어 돌려준다(다시 실행하면 이어서 처리).
 */
export async function purgeApplicants(term: string): Promise<WriteResult<{ purged: number; failed: number }>> {
  if (!isSheetsConfigured()) return { ok: false, code: "UPSTREAM", message: "시트가 연결되지 않아 삭제할 수 없어요." };
  const sheet = await readAll();
  if ("ok" in sheet) return sheet;
  const targets = sheet.items.filter((a) => a.term === term && !a.purged);
  const updates: Parameters<typeof updateCells>[1] = [];
  let failed = 0;
  for (const a of targets) {
    const rowNumber = sheet.rowById.get(a.id);
    if (!rowNumber) continue;
    if (a.fileId) {
      try {
        await deleteFile(a.fileId);
      } catch (error) {
        failed += 1;
        console.warn("[repo:applicants] file delete failed", { id: a.id, error: error instanceof Error ? error.message : error });
        continue;
      }
    }
    for (const column of ["name", "contact", "file_url", "file_id"]) {
      if (sheet.header.includes(column)) updates.push({ tab: APPLICANT_TAB, rowNumber, column, value: "" });
    }
  }
  await updateCells({ [APPLICANT_TAB]: sheet.header }, updates);
  return { ok: true, data: { purged: targets.length - failed, failed } };
}
