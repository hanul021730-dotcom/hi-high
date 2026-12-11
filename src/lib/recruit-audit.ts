// FN-A11a 접수 점검 (BL-89): 저장소(S3) 파일 · Applicants 행 · 드라이브 사본을 맞춰 본다. 순수 함수(네트워크 없음).
// 2026-12-11 부하 시험에서 접수 30건은 다 들어왔는데 드라이브 사본만 일부 빠졌고, 화면에서는 알 수 없었다 → 운영진이 눌러서 확인한다.

export type StoredFile = { key: string; size: number; modifiedAt: number };
export type AuditRow = { id: string; name: string; fileId: string; driveUrl: string };

export type ApplicantAudit = {
  /** 저장소 폴더의 파일 수 */
  files: number;
  /** 파일이 적힌 접수 행 수 */
  rows: number;
  /** 드라이브 사본 주소가 적힌 행 수 */
  copies: number;
  /** 파일은 있는데 접수 기록이 없다(올라온 지 15분이 지난 것만) → 운영진이 지원자에게 확인 */
  unrecorded: { fileName: string; size: number; modifiedAt: number }[];
  /** 방금 올라와 아직 접수 중일 수 있는 파일 수(접수표 유효 시간 15분 안) */
  pending: number;
  /** 접수 기록은 있는데 파일이 없다 */
  lost: { id: string; name: string }[];
  /** 파일은 있는데 드라이브 사본이 없다 → 다시 복사 대상 */
  uncopied: { id: string; name: string }[];
};

/** 접수표(15분)가 살아 있는 동안은 "접수 중"일 수 있어서 기록 없는 파일로 세지 않는다. */
export const PENDING_WINDOW_MS = 15 * 60_000;

/** 시트에서 온 값이라 드라이브 주소일 때만 사본으로 본다. */
export function isDriveLink(url: string): boolean {
  return /^https:\/\/(drive|docs)\.google\.com\//.test(url);
}

/**
 * folder = 이 기수의 저장소 폴더(`prod/13기/`). rows = 이 기수의 접수 행 중 파일이 적힌 것.
 * 다른 폴더에 있는 파일(옛 저장 위치)은 목록에 없으므로 "파일 없음"으로 보지 않는다.
 */
export function auditApplicants(input: { folder: string; files: readonly StoredFile[]; rows: readonly AuditRow[]; now: number }): ApplicantAudit {
  const files = input.files.filter((f) => f.key !== input.folder && !f.key.endsWith("/"));
  const stored = new Set(files.map((f) => f.key));
  const recorded = new Set(input.rows.map((r) => r.fileId));
  const orphans = files.filter((f) => !recorded.has(f.key));
  const settled = orphans.filter((f) => input.now - f.modifiedAt >= PENDING_WINDOW_MS);
  const inFolder = (r: AuditRow) => r.fileId.startsWith(input.folder);
  return {
    files: files.length,
    rows: input.rows.length,
    copies: input.rows.filter((r) => isDriveLink(r.driveUrl)).length,
    unrecorded: settled.map((f) => ({ fileName: f.key.slice(input.folder.length) || f.key, size: f.size, modifiedAt: f.modifiedAt })).sort((a, b) => a.modifiedAt - b.modifiedAt),
    pending: orphans.length - settled.length,
    lost: input.rows.filter((r) => inFolder(r) && !stored.has(r.fileId)).map((r) => ({ id: r.id, name: r.name })),
    uncopied: input.rows.filter((r) => !isDriveLink(r.driveUrl) && (!inFolder(r) || stored.has(r.fileId))).map((r) => ({ id: r.id, name: r.name })),
  };
}

/** 세 곳이 다 맞는가(접수 중인 파일은 문제로 보지 않는다). */
export function isAuditClean(audit: ApplicantAudit): boolean {
  return audit.unrecorded.length === 0 && audit.lost.length === 0 && audit.uncopied.length === 0;
}
