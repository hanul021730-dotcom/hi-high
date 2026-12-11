// Applicants 탭 (DSGN-02 §2.6b) · 지원서 제출 입력 · 접수 일정 파서 (FN-P15 · P15a · A11)
import { z } from "zod";
import { parseDate } from "@/lib/format";
import { sheetText } from "./common";

export const APPLICANT_TAB = "Applicants";
export const APPLICANT_ID_RE = /^P-\d{8}-[0-9a-f]{4}$/;
// 2026-11-18(BL-70): 접수·검토·완료 → 확인 필요(방금 들어옴) · 문제 있음(검수했는데 문제) · 이상 없음(검수 끝, 멀쩡). 시트에 남은 옛 값은 reviewed→확인 필요, done→이상 없음으로 읽는다.
// 2026-11-26(BL-83): 화면 표시만 이상 없음 → 검토 완료(시트 값 ok는 그대로).
export const APPLICANT_STATUSES = ["received", "issue", "ok"] as const;
export type ApplicantStatus = (typeof APPLICANT_STATUSES)[number];
export const APPLICANT_STATUS_LABEL: Record<ApplicantStatus, string> = { received: "확인 필요", issue: "문제 있음", ok: "검토 완료" };

/** 파일은 브라우저가 저장소(S3)로 직접 올리므로 서버 요청 한도와 무관하다. 사진이 든 지원서를 넉넉히 받는 크기. */
export const MAX_FILE_MB = 20;
export const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;
/** 허용 확장자 → 허용 MIME(브라우저마다 달라서 비어 있거나 octet-stream도 허용). 실행 파일은 여기 없으므로 자연히 거부된다. */
export const ALLOWED_FILES: Record<string, readonly string[]> = {
  pdf: ["application/pdf"],
  docx: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/zip"],
  hwp: ["application/x-hwp", "application/haansofthwp", "application/vnd.hancom.hwp"],
  hwpx: ["application/hwp+zip", "application/haansofthwpx", "application/vnd.hancom.hwpx", "application/zip"],
};
export const ALLOWED_EXTENSIONS = Object.keys(ALLOWED_FILES);
const GENERIC_MIMES = ["", "application/octet-stream"];

/** 휴대폰 번호를 010-0000-0000 으로. 아니면 "". */
export function normalizeContact(value: unknown): string {
  const digits = String(value ?? "").replace(/\D/g, "");
  return /^01[016789]\d{8}$/.test(digits) ? `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}` : "";
}

export const ApplicationInputSchema = z.object({
  // 글자로 시작하고 글자 · 공백 · 가운뎃점 · 하이픈 · 마침표만: 시트 셀에서 수식(=, +, @ …)으로 읽히거나 파일 이름을 깨뜨리는 글자를 막는다
  name: z
    .string()
    .trim()
    .min(2, "이름은 2자 이상 적어 주세요")
    .max(20, "이름은 20자까지예요")
    .regex(/^\p{L}[\p{L} .·-]*$/u, "이름에는 글자만 적어 주세요"),
  contact: z.preprocess((v) => normalizeContact(v), z.string().min(1, "휴대폰 번호를 010-0000-0000 형식으로 적어 주세요")),
  agree: z.preprocess((v) => v === "on" || v === "true" || v === true, z.literal(true, { message: "개인정보 수집 · 보관 안내에 동의해 주세요" })),
});
export type ApplicationInput = z.infer<typeof ApplicationInputSchema>;

/** 파일 검사: 확장자 + MIME + 크기 (FN-P15a). 통과하면 확장자를 돌려준다. */
export function validateApplicationFile(file: { name: string; type: string; size: number }): { ok: true; ext: string } | { ok: false; message: string } {
  if (!file.name || file.size === 0) return { ok: false, message: "지원서 파일을 골라 주세요" };
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const mimes = ALLOWED_FILES[ext];
  if (!mimes) return { ok: false, message: "pdf · docx · hwp · hwpx 파일만 올릴 수 있어요" };
  if (file.size > MAX_FILE_BYTES) return { ok: false, message: `${MAX_FILE_MB}MB 이하 파일만 올릴 수 있어요` };
  const type = (file.type || "").toLowerCase();
  if (!GENERIC_MIMES.includes(type) && !mimes.includes(type)) return { ok: false, message: "파일 형식이 확장자와 달라요. 다른 파일로 시도해 주세요" };
  return { ok: true, ext };
}

/** 파일명 `{기수}_{이름}_{연락처 뒤 4자리}.{ext}`. 파일명에 못 쓰는 글자는 뺀다. */
export function applicationFileName(term: string, name: string, contact: string, ext: string): string {
  const safe = name.replace(/[\\/:*?"<>|\s]+/g, "").slice(0, 20) || "지원자";
  return `${term}_${safe}_${contact.replace(/\D/g, "").slice(-4)}.${ext}`;
}

/**
 * 저장소 키 `{구분}/{기수}기/{기수}_{이름}_{연락처 뒤 4}_{무작위}.{ext}`. 무작위 꼬리가 있어 같은 이름끼리 덮어쓰지 않는다.
 * 구분(prefix)은 dev · prod처럼 환경을 나누는 폴더.
 */
export function applicationObjectKey(input: { prefix: string; term: string; name: string; contact: string; ext: string; nonce: string }): string {
  const term = safeTerm(input.term);
  const nonce = input.nonce.replace(/[^0-9a-z]+/g, "").slice(0, 12) || "0";
  const base = applicationFileName(term, input.name, input.contact, input.ext);
  const withNonce = base.replace(/(.[^.]+)$/, `_${nonce}$1`);
  return `${applicationFolder(input.prefix, term)}${withNonce}`;
}

function safeTerm(term: string): string {
  return term.replace(/[^0-9A-Za-z가-힣-]+/g, "").slice(0, 10) || "0";
}

/** 한 기수의 지원서가 모이는 저장소 폴더 `{구분}/{기수}기/` (끝에 `/` 포함). 접수 점검(FN-A11a)이 이 폴더를 센다. */
export function applicationFolder(prefix: string, term: string): string {
  return `${prefix}/${safeTerm(term)}기/`;
}

/** 저장소 키의 마지막 조각(내려받을 때 파일 이름). */
export function objectFileName(key: string): string {
  return key.split("/").pop() || "application";
}

// ── 접수 일정 (`단계|기간` 줄) ──
export type ScheduleStage = { stage: string; period: string; start: string | null; end: string | null };

const MD_RE = /(?:(\d{4})[./-])?(\d{1,2})[./-](\d{1,2})/g;

const STALE_DAYS = 120; // 연도 없는 일정이 이보다 오래 지났으면 "다음 해 일정"으로 본다(모집은 매년 비슷한 때 열린다)

/** "3/2(월)~3/13(금)" 같은 기간에서 날짜를 뽑는다(연도가 없으면 올해, 끝이 시작보다 앞이면 다음 해, 120일 넘게 지난 날짜면 다음 해). */
function periodDates(period: string, today: string): { start: string | null; end: string | null } {
  const baseYear = Number(today.slice(0, 4)) || new Date().getFullYear();
  const found: { iso: string; explicitYear: boolean }[] = [];
  for (const m of period.matchAll(MD_RE)) {
    const y = m[1] ? Number(m[1]) : baseYear;
    const iso = `${y}-${String(m[2]).padStart(2, "0")}-${String(m[3]).padStart(2, "0")}`;
    if (parseDate(iso)) found.push({ iso, explicitYear: Boolean(m[1]) });
  }
  if (found.length === 0) return { start: null, end: null };
  let start = found[0]!.iso;
  let end = found[found.length - 1]!.iso;
  const plusYear = (d: string) => `${Number(d.slice(0, 4)) + 1}${d.slice(4)}`;
  if (end < start) end = plusYear(end);
  if (!found.some((f) => f.explicitYear) && end < addDays(today, -STALE_DAYS)) {
    start = plusYear(start);
    end = plusYear(end);
  }
  return { start, end };
}

/** 한 줄에 하나 `단계|기간`. 형식이 틀린 줄은 건너뛴다. */
export function parseSchedule(text: string, today: string): ScheduleStage[] {
  return text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .flatMap((line) => {
      const i = line.indexOf("|");
      if (i <= 0) return [];
      const stage = line.slice(0, i).trim();
      const period = line.slice(i + 1).trim();
      if (!stage || !period) return [];
      return [{ stage, period, ...periodDates(period, today) }];
    });
}

/** SCR-P07 일정 카드 날짜: `1.7 – 1.28` · `1.31`(요일 · 연도 없이 짧게). 날짜를 못 읽으면 적힌 그대로. */
export function formatStageDates(stage: Pick<ScheduleStage, "period" | "start" | "end">): string {
  if (!stage.start || !stage.end) return stage.period;
  const md = (iso: string) => `${Number(iso.slice(5, 7))}.${Number(iso.slice(8, 10))}`;
  return stage.start === stage.end ? md(stage.start) : `${md(stage.start)} – ${md(stage.end)}`;
}

/** 첫 화면의 접수 기간(recruit_period)과 첫 일정 단계가 같은 날짜인가. 어느 한쪽 날짜를 못 읽으면 판단하지 않는다(true). */
export function periodMatchesFirstStage(period: string, stages: ScheduleStage[], today: string): boolean {
  const first = stages[0];
  if (!period || !first?.start) return true;
  const own = periodDates(period, today);
  if (!own.start) return true;
  return own.start === first.start && own.end === first.end;
}

/** 오늘이 속한 단계(없으면 -1)와 오늘 이후 첫 단계(없으면 null). */
export function scheduleStatus(stages: ScheduleStage[], today: string): { currentIndex: number; next: ScheduleStage | null } {
  const currentIndex = stages.findIndex((s) => s.start && s.end && s.start <= today && today <= s.end);
  const next = stages.find((s) => s.start && s.start > today) ?? null;
  return { currentIndex, next };
}

/** 일정의 마지막 날짜(모집 종료일). 날짜를 못 읽으면 null. */
export function scheduleEndDate(stages: ScheduleStage[]): string | null {
  const ends = stages.map((s) => s.end).filter((d): d is string => Boolean(d));
  return ends.length ? ends.sort().pop()! : null;
}

/** YYYY-MM-DD 에 n일을 더한다(UTC 정오 기준이라 시간대 영향 없음). */
/** YYYY-MM-DD에 달 수를 더한다(말일이 없으면 그 달 말일). */
export function addMonths(date: string, months: number): string {
  const p = parseDate(date);
  if (!p) return date;
  const last = new Date(Date.UTC(p.y, p.m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(p.y, p.m - 1 + months, Math.min(p.d, last), 12)).toISOString().slice(0, 10);
}

/** 지원서 보관 기한(개월). 이 기간이 지난 뒤 운영진이 직접 삭제한다 — 자동 삭제는 하지 않는다. */
export const RETENTION_MONTHS = 6;

export function addDays(date: string, days: number): string {
  const p = parseDate(date);
  if (!p) return date;
  return new Date(Date.UTC(p.y, p.m - 1, p.d + days, 12)).toISOString().slice(0, 10);
}

// ── 시트 행 ──
export const ApplicantRowSchema = z.object({
  id: z.string().regex(APPLICANT_ID_RE),
  submitted_at: z.string().trim().min(1),
  term: z.string().trim().min(1),
  name: sheetText,
  contact: sheetText,
  dept1: sheetText, // 1지망 부서 칸은 폼에서 뺐다(11/04). 열이 남아 있으면 빈 값
  file_id: sheetText,
  file_url: sheetText,
  drive_url: sheetText, // 선택 열: 드라이브로 복사된 파일 주소(없으면 복사 여부를 알 수 없음)
  status: z.preprocess((v) => (v === "done" ? "ok" : v === "reviewed" ? "received" : v), z.enum(APPLICANT_STATUSES)).catch("received"),
  note: sheetText,
});
export type ApplicantRow = z.infer<typeof ApplicantRowSchema>;

export type Applicant = {
  id: string;
  submittedAt: string;
  term: string;
  name: string;
  contact: string;
  fileId: string;
  fileUrl: string;
  /** 드라이브 지원서 폴더로 복사된 파일 주소. 아직이면 "" */
  driveUrl: string;
  status: ApplicantStatus;
  note: string;
  /** 삭제 절차가 끝나 이름 · 연락처 · 링크가 비워진 행 */
  purged: boolean;
};

export const SetApplicantStatusInputSchema = z.object({ id: z.string().regex(APPLICANT_ID_RE), status: z.enum(APPLICANT_STATUSES) });
export const SaveApplicantNoteInputSchema = z.object({ id: z.string().regex(APPLICANT_ID_RE), note: z.string().trim().max(200, "메모는 200자까지예요") });
export const PurgeApplicantsInputSchema = z.object({ term: z.string().trim().min(1).max(10) });
export const DeleteApplicantInputSchema = z.object({ id: z.string().regex(APPLICANT_ID_RE) });

/** CSV(면접 시간표 작성용): 접수 시각 · 이름 · 연락처 · 상태 · 메모. 엑셀용 BOM 포함. */
export function applicantsToCsv(items: readonly Applicant[]): string {
  const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const lines = [["접수 시각", "이름", "연락처", "상태", "메모"], ...items.map((a) => [a.submittedAt, a.name, a.contact, APPLICANT_STATUS_LABEL[a.status], a.note])];
  return `﻿${lines.map((l) => l.map(cell).join(",")).join("\r\n")}\r\n`;
}
