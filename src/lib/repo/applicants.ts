import "server-only";
// Applicants 탭 → 지원서 접수 · 지원자 관리 (FN-P15a · A11). 운영진 목록은 캐시 없음.
// 인증 없이 행이 추가되는 두 번째 탭 — append는 registerApplicant 하나뿐이고, 호출자가 봇 방지 · 검증 · 접수표 확인을 마친 뒤여야 한다.
// 지원서 파일은 저장소(S3, lib/aws/s3.ts)에 있고 시트에는 키(file_id)만 적는다.
// 운영진이 한꺼번에 볼 수 있게 접수 뒤 드라이브 지원서 폴더로도 복사한다(공용 계정 Apps Script 창구, 서비스 계정은 드라이브에 못 쓴다).
import { randomBytes } from "node:crypto";
import { deleteObject, getObjectSize, listObjects, presignDownload, presignUpload } from "@/lib/aws/s3";
import { env, isRecruitStorageConfigured, isSheetsConfigured, isUploadConfigured, publicEnv } from "@/lib/env";
import { nowKST, todayKST } from "@/lib/format";
import { AppsScriptError, callAppsScript } from "@/lib/google/apps-script";
import { appendRow, deleteRow, readTabs, updateCells, type SheetRow } from "@/lib/google/sheets";
import { auditApplicants, type ApplicantAudit } from "@/lib/recruit-audit";
import { APPLICANT_ID_RE, APPLICANT_TAB, applicationFolder, applicationObjectKey, ApplicantRowSchema, MAX_FILE_BYTES, objectFileName, type Applicant, type ApplicantStatus } from "@/lib/schemas/applicant";
import { seedApplicants } from "@/lib/seed";
import { getSiteConfig } from "./config";

const REQUIRED = ["id", "submitted_at", "term", "name", "contact", "file_id", "file_url", "status"];
type WriteResult<T = { id: string }> = { ok: true; data: T } | { ok: false; code: "NOT_FOUND" | "UPSTREAM"; message: string };

function toApplicant(row: SheetRow): Applicant | null {
  const parsed = ApplicantRowSchema.safeParse(row.cells);
  if (!parsed.success) {
    console.warn("[repo:applicants] invalid row", { row: row.rowNumber, id: row.cells["id"], issues: parsed.error.issues.map((i) => i.path.join(".")) });
    return null;
  }
  const r = parsed.data;
  return { id: r.id, submittedAt: r.submitted_at, term: r.term, name: r.name, contact: r.contact, fileId: r.file_id, fileUrl: r.file_url, driveUrl: r.drive_url, status: r.status, note: r.note, purged: !r.name && !r.contact && !r.file_url };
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

/** 업로드 자리 만들기: 저장소 키를 정하고 브라우저가 직접 올릴 서명 주소(10분)를 돌려준다. 시트는 읽지 않는다. */
export async function createApplicationUpload(input: { term: string; name: string; contact: string; ext: string; contentType: string; size: number }): Promise<{ key: string; url: string; headers: Record<string, string> }> {
  const key = applicationObjectKey({ prefix: env().RECRUIT_S3_PREFIX, term: input.term, name: input.name, contact: input.contact, ext: input.ext, nonce: randomBytes(4).toString("hex") });
  const upload = await presignUpload({ key, contentType: input.contentType, size: input.size });
  return { key, ...upload };
}

export type RegisterResult = { status: "created"; id: string } | { status: "same"; id: string } | { status: "missing" } | { status: "size-mismatch" } | { status: "duplicate" };

/**
 * 접수 기록. 저장소에 파일이 신고한 크기로 있는지 확인 → 시트를 **한 번** 읽어 중복 확인과 헤더를 같이 얻음 → 행 추가.
 * - 같은 파일(키)로 이미 접수됐으면 그 접수를 그대로 돌려준다(같은 접수표로 두 번 불러도 한 건).
 * - 같은 기수 · 연락처가 다른 파일로 이미 있으면 방금 올린 파일을 지우고 duplicate.
 * id = P-YYYYMMDD-xxxx. file_url에는 운영진 화면의 내려받기 주소(로그인 필요)를 적는다. 시트에 없는 선택 열(dept1 등)은 건너뛴다.
 */
export async function registerApplicant(input: { term: string; name: string; contact: string; key: string; size: number }): Promise<RegisterResult> {
  if (!isSheetsConfigured()) throw new Error("시트가 연결되지 않아 저장할 수 없어요");
  const size = await getObjectSize(input.key);
  if (size === null) return { status: "missing" };
  if (size !== input.size || size > MAX_FILE_BYTES) {
    await deleteObject(input.key).catch(() => undefined);
    return { status: "size-mismatch" };
  }
  const sheet = await readAll();
  if ("ok" in sheet) throw new Error(sheet.message);
  const same = sheet.items.find((a) => a.fileId === input.key);
  if (same) return { status: "same", id: same.id };
  if (sheet.items.some((a) => a.term === input.term && a.contact === input.contact)) {
    await deleteObject(input.key).catch(() => undefined);
    return { status: "duplicate" };
  }
  const id = `P-${todayKST().replace(/-/g, "")}-${randomBytes(2).toString("hex")}`;
  const fileUrl = `${publicEnv.siteUrl.replace(/\/$/, "")}/admin/applicants/file/${id}`;
  await appendRow(APPLICANT_TAB, sheet.header, { id, submitted_at: nowKST(), term: input.term, name: input.name, contact: input.contact, dept1: "", file_id: input.key, file_url: fileUrl, status: "received", note: "" });
  return { status: "created", id };
}

export type DriveCopyResult = { status: "copied"; url: string } | { status: "skipped"; reason: "not-configured" | "no-folder" | "no-file" } | { status: "failed"; message: string };

/** 드라이브 복사를 쓸 수 있는가: Apps Script 창구가 연결돼 있고 설정에 지원서 폴더가 있다. */
export async function isDriveCopyEnabled(): Promise<boolean> {
  if (!isUploadConfigured()) return false;
  return Boolean((await getSiteConfig()).recruit_folder_id);
}

/**
 * 지원서 한 건을 드라이브 지원서 폴더의 "{기수}기/"로 복사한다(FN-P15a). 접수 직후 자동으로 한 번, 실패하면 운영진 화면에서 다시.
 * 사이트는 5분짜리 내려받기 주소만 넘기고, 받기 · 저장은 공용 계정 Apps Script가 한다. 같은 이름이 있으면 다시 만들지 않는다.
 * 시트에 drive_url 열이 있으면 복사된 주소를 적는다. 주소 · 이름은 로그에 남기지 않는다.
 */
export async function copyApplicantToDrive(id: string): Promise<DriveCopyResult> {
  // 건너뛸 때도 이유를 로그에 남긴다 — 조용히 넘어가면 "왜 드라이브에 안 들어오지"를 찾을 수 없다(2026-11-06)
  if (!isUploadConfigured() || !isSheetsConfigured()) {
    console.warn("[repo:applicants] drive copy skipped: APPS_SCRIPT_UPLOAD_URL · SECRET이 이 배포에 없어요(값을 넣은 뒤 만든 배포인지 확인)", { id });
    return { status: "skipped", reason: "not-configured" };
  }
  const folderId = (await getSiteConfig()).recruit_folder_id;
  if (!folderId) {
    console.warn("[repo:applicants] drive copy skipped: 사이트 설정에 드라이브 지원서 폴더가 없어요", { id });
    return { status: "skipped", reason: "no-folder" };
  }
  try {
    const sheet = await readAll();
    if ("ok" in sheet) throw new Error(sheet.message);
    const applicant = sheet.items.find((a) => a.id === id);
    if (!applicant?.fileId) return { status: "skipped", reason: "no-file" };
    const name = objectFileName(applicant.fileId);
    const url = await presignDownload(applicant.fileId, name);
    const saved = await callAppsScript<{ fileId: string; fileUrl: string }>("saveApplication", { folderId, term: applicant.term, name, url }, 55_000);
    const rowNumber = sheet.rowById.get(id);
    if (rowNumber && sheet.header.includes("drive_url")) {
      await updateCells({ [APPLICANT_TAB]: sheet.header }, [{ tab: APPLICANT_TAB, rowNumber, column: "drive_url", value: saved.fileUrl }]);
    }
    return { status: "copied", url: saved.fileUrl };
  } catch (error) {
    const message = error instanceof AppsScriptError ? error.message : "드라이브로 복사하지 못했어요. 잠시 후 다시 시도해 주세요.";
    console.warn("[repo:applicants] drive copy failed", { id, error: error instanceof Error ? error.message : error });
    return { status: "failed", message };
  }
}

/**
 * 지원자 한 명 삭제(BL-55, 운영진 화면 [삭제] → 확인 팝업): 저장소(S3) 파일을 먼저 지우고, 성공하면 시트 행을 지운다.
 * 파일 삭제에 실패하면 행을 남겨 두고 멈춘다(파일만 남는 일이 없게). 드라이브 사본은 지우지 않는다 — 운영진이 직접(2026-11-10 결정).
 * 쓰기 직전에 id로 행을 다시 찾는다(CLAUDE.md 6).
 */
export async function deleteApplicant(id: string): Promise<WriteResult<{ name: string; driveUrl: string }>> {
  if (!isSheetsConfigured()) return { ok: false, code: "UPSTREAM", message: "시트가 연결되지 않아 삭제할 수 없어요." };
  const sheet = await readAll();
  if ("ok" in sheet) return sheet;
  const applicant = sheet.items.find((a) => a.id === id);
  const rowNumber = sheet.rowById.get(id);
  if (!applicant || !rowNumber) return { ok: false, code: "NOT_FOUND", message: "지원자를 찾지 못했어요. 새로고침해 주세요." };
  if (applicant.fileId) {
    try {
      await deleteObject(applicant.fileId);
    } catch (error) {
      console.warn("[repo:applicants] delete: file delete failed", { id, error: error instanceof Error ? error.message : error });
      return { ok: false, code: "UPSTREAM", message: "지원서 파일을 지우지 못해 삭제를 멈췄어요. 잠시 후 다시 시도해 주세요." };
    }
  }
  await deleteRow(APPLICANT_TAB, rowNumber);
  return { ok: true, data: { name: applicant.name, driveUrl: applicant.driveUrl } };
}

/** 운영진 내려받기: 접수 id → 5분짜리 서명 주소. 없는 id · 삭제된 파일은 null. */
export async function getApplicantFileUrl(id: string): Promise<string | null> {
  if (!APPLICANT_ID_RE.test(id) || !isSheetsConfigured()) return null;
  const sheet = await readAll();
  if ("ok" in sheet) return null;
  const applicant = sheet.items.find((a) => a.id === id);
  if (!applicant?.fileId) return null;
  return presignDownload(applicant.fileId, objectFileName(applicant.fileId));
}

/** 운영진 목록(캐시 없음): 기수 · 상태 필터, 기수 목록(내림차순), 선택 기수의 상태별 건수. */
export async function listApplicantsForAdmin(params: { term: string; status: ApplicantStatus | "all" }): Promise<{ items: Applicant[]; counts: Record<ApplicantStatus, number>; terms: string[]; purged: number; error?: string }> {
  const sheet = await readAll();
  if ("ok" in sheet) return { items: [], counts: { received: 0, issue: 0, ok: 0 }, terms: [], purged: 0, error: sheet.message };
  const terms = [...new Set(sheet.items.map((a) => a.term))].sort((a, b) => Number(b) - Number(a) || b.localeCompare(a));
  const inTerm = sheet.items.filter((a) => a.term === params.term);
  const counts = { received: inTerm.filter((a) => a.status === "received").length, issue: inTerm.filter((a) => a.status === "issue").length, ok: inTerm.filter((a) => a.status === "ok").length };
  const items = inTerm.filter((a) => params.status === "all" || a.status === params.status).sort(byNewest);
  return { items, counts, terms, purged: inTerm.filter((a) => a.purged).length };
}

/** 인사이트(FN-A19): 기수별 접수 건수. 30일 정리로 이름이 지워진 행도 센다(사람 수는 그대로라서). 숫자만, 개인정보는 내보내지 않는다. */
export async function countApplicantsByTerm(): Promise<{ counts: Record<string, number>; error?: string }> {
  const sheet = await readAll();
  if ("ok" in sheet) return { counts: {}, error: sheet.message };
  const counts: Record<string, number> = {};
  for (const a of sheet.items) counts[a.term] = (counts[a.term] ?? 0) + 1;
  return { counts };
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
 * 지원서 삭제(FN-A11, 보관 6개월 뒤 운영진이 직접 누른다): 해당 기수 행의 저장소(S3) 파일 삭제 → name · contact · file_url · file_id 비움. 행은 통계용으로 남긴다.
 * 파일 삭제에 실패한 행은 건너뛰고 세어 돌려준다(다시 실행하면 이어서 처리).
 * 드라이브로 복사해 둔 것이 있으면 지원서 폴더의 "{기수}기/"를 휴지통으로 보낸다(drive: 보낸 파일 수 · "failed" · 복사를 안 쓰면 null).
 */
export async function purgeApplicants(term: string): Promise<WriteResult<{ purged: number; failed: number; drive: number | "failed" | null }>> {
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
        await deleteObject(a.fileId);
      } catch (error) {
        failed += 1;
        console.warn("[repo:applicants] file delete failed", { id: a.id, error: error instanceof Error ? error.message : error });
        continue;
      }
    }
    for (const column of ["name", "contact", "file_url", "file_id", "drive_url"]) {
      if (sheet.header.includes(column)) updates.push({ tab: APPLICANT_TAB, rowNumber, column, value: "" });
    }
  }
  await updateCells({ [APPLICANT_TAB]: sheet.header }, updates);
  let drive: number | "failed" | null = null;
  const folderId = isUploadConfigured() ? (await getSiteConfig()).recruit_folder_id : "";
  if (folderId) {
    try {
      drive = (await callAppsScript<{ trashed: number }>("trashRecruitTerm", { folderId, term }, 55_000)).trashed;
    } catch (error) {
      drive = "failed";
      console.warn("[repo:applicants] drive folder trash failed", { term, error: error instanceof Error ? error.message : error });
    }
  }
  return { ok: true, data: { purged: targets.length - failed, failed, drive } };
}

/**
 * 접수 점검(FN-A11a, BL-89): 이 기수의 저장소(S3) 폴더 · Applicants 행 · 드라이브 사본을 맞춰 본다. 읽기만 한다(아무것도 고치지 않는다).
 * 삭제 절차로 비워진 행은 파일이 없는 게 정상이라 빼고 센다. 파일 이름 · 지원자 이름은 로그에 남기지 않는다.
 */
export async function auditApplicantFiles(term: string, now: number = Date.now()): Promise<{ ok: true; data: ApplicantAudit } | { ok: false; code: "UPSTREAM"; message: string }> {
  if (!isSheetsConfigured() || !isRecruitStorageConfigured()) return { ok: false, code: "UPSTREAM", message: "시트와 지원서 저장소(S3)가 연결돼 있어야 점검할 수 있어요." };
  const sheet = await readAll();
  if ("ok" in sheet) return sheet;
  const folder = applicationFolder(env().RECRUIT_S3_PREFIX, term);
  try {
    const files = await listObjects(folder);
    const rows = sheet.items.filter((a) => a.term === term && !a.purged && a.fileId).map((a) => ({ id: a.id, name: a.name, fileId: a.fileId, driveUrl: a.driveUrl }));
    return { ok: true, data: auditApplicants({ folder, files, rows, now }) };
  } catch (error) {
    console.warn("[repo:applicants] audit: list failed", { term, error: error instanceof Error ? error.name : error });
    return { ok: false, code: "UPSTREAM", message: "저장소(S3)의 파일 목록을 읽지 못했어요. 저장소 키에 목록 권한(s3:ListBucket)이 있는지 확인해 주세요." };
  }
}

/**
 * 드라이브 사본이 빠진 접수를 **한 건씩 차례로** 다시 복사한다(FN-A11a). 한꺼번에 보내면 구글 쪽 한도에 걸려 또 빠진다.
 * 서버 실행 시간 안에 끝나도록 budgetMs가 지나면 멈추고 남은 건수를 돌려준다(다시 누르면 이어서). 연달아 두 번 실패하면 멈춘다.
 */
export async function copyMissingToDrive(term: string, budgetMs = 40_000): Promise<WriteResult<{ copied: number; failed: number; left: number }>> {
  const audit = await auditApplicantFiles(term);
  if (!audit.ok) return audit;
  const targets = audit.data.uncopied;
  const startedAt = Date.now();
  let copied = 0;
  let failed = 0;
  let streak = 0;
  let done = 0;
  for (const target of targets) {
    if (Date.now() - startedAt > budgetMs || streak >= 2) break;
    const result = await copyApplicantToDrive(target.id);
    done += 1;
    if (result.status === "skipped" && result.reason !== "no-file") {
      return { ok: false, code: "UPSTREAM", message: result.reason === "no-folder" ? "사이트 설정에 드라이브 지원서 폴더를 먼저 넣어 주세요." : "드라이브 저장 창구(Apps Script)가 아직 연결되지 않았어요." };
    }
    if (result.status === "copied") {
      copied += 1;
      streak = 0;
    } else {
      failed += 1;
      streak += 1;
    }
  }
  return { ok: true, data: { copied, failed, left: targets.length - done } };
}
