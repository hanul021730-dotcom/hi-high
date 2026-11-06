"use server";
// FN-P15 모집 알림 신청 · FN-P15a 지원서 사이트 제출 — 인증 없는 쓰기 2개.
// 봇 방지: ① honeypot ② 같은 브라우저 1분 1건(쿠키, 알림) ③ IP당 10분 5건(알림) · 3건(지원서). 파일 내용 · 토큰은 로그 · 응답에 남기지 않는다.
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { isSheetsConfigured, isProduction } from "@/lib/env";
import { todayKST } from "@/lib/format";
import { ensureChildFolder, listFolderFileNames, uploadFile } from "@/lib/google/drive";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";
import { appendApplicant, hasApplicant } from "@/lib/repo/applicants";
import { getSiteConfig } from "@/lib/repo/config";
import { addRecruitAlert } from "@/lib/repo/recruit-alerts";
import { applicationFileName, ApplicationInputSchema, parseSchedule, scheduleStatus, validateApplicationFile } from "@/lib/schemas/applicant";
import { RECRUIT_ALERT_COOKIE, RecruitAlertInputSchema } from "@/lib/schemas/recruit";
import type { ActionResult } from "@/lib/types";

const ipLimiter = createRateLimiter({ windowMs: 10 * 60_000, max: 5 });
const applyLimiter = createRateLimiter({ windowMs: 10 * 60_000, max: 3 });

export async function subscribeRecruitAlertAction(input: unknown): Promise<ActionResult<{ added: boolean }>> {
  const record = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  // ① honeypot: 값이 있으면 저장하지 않고 성공처럼 응답
  if (String(record.website ?? "") !== "") return { ok: true, data: { added: true } };

  const jar = await cookies();
  if (jar.get(RECRUIT_ALERT_COOKIE)) return { ok: false, code: "CONFLICT", message: "잠시 후 다시 신청해 주세요 (1분)." };
  if (!ipLimiter.hit(clientIp(await headers()))) return { ok: false, code: "CONFLICT", message: "요청이 너무 많아요. 10분 뒤에 다시 시도해 주세요." };

  const parsed = RecruitAlertInputSchema.safeParse(record);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: parsed.error.issues[0]?.message ?? "이메일 주소를 확인해 주세요." };
  if (!isSheetsConfigured()) return { ok: false, code: "UPSTREAM", message: "지금은 예시 데이터 모드라 알림 신청을 저장할 수 없어요." };

  try {
    const config = await getSiteConfig();
    const result = await addRecruitAlert({ email: parsed.data.email, term: config.recruit_term });
    jar.set(RECRUIT_ALERT_COOKIE, "1", { httpOnly: true, sameSite: "lax", path: "/recruit", maxAge: 60, secure: isProduction() });
    return { ok: true, data: result };
  } catch (error) {
    console.warn("[action:subscribeRecruitAlert]", error instanceof Error ? error.message : error);
    return { ok: false, code: "UPSTREAM", message: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
}

/** 모집 페이지 <form> 어댑터 (클라이언트 JS 없이 동작). 결과는 쿼리로 돌려준다. */
export async function subscribeRecruitAlertFormAction(formData: FormData): Promise<void> {
  const result = await subscribeRecruitAlertAction({ email: formData.get("email"), website: formData.get("website") });
  const q = new URLSearchParams();
  if (result.ok) q.set("alert", result.data?.added ? "ok" : "dup");
  else {
    q.set("alert", "error");
    q.set("msg", result.message);
  }
  redirect(`/recruit?${q.toString()}#recruit-alert`);
}

// ── FN-P15a 지원서 제출 (multipart) ──

export type ApplicationResult = ActionResult<{ id: string; receipt: string; nextStep: string | null }>;

/**
 * 순서: honeypot → recruit_on · 폴백 아님 → IP 10분 3건 → 입력 · 파일 검증 → 시트 연결 → 중복 연락처 →
 * 드라이브 recruit/{기수}기/ 업로드 → Applicants 행 추가. 드라이브 실패면 행 없음, 시트 실패면 file_id를 로그에 남긴다(고아 파일, 런북).
 */
export async function submitApplicationAction(formData: FormData): Promise<ApplicationResult> {
  if (String(formData.get("website") ?? "") !== "") return { ok: true, data: { id: "P-00000000-0000", receipt: "0000", nextStep: null } };

  const config = await getSiteConfig();
  if (!config.recruit_on) return { ok: false, code: "VALIDATION", message: "지금은 모집 기간이 아니에요." };
  if (config.recruit_form_url) return { ok: false, code: "VALIDATION", message: "지금은 구글폼으로 제출을 받고 있어요. 페이지의 버튼을 눌러 주세요." };
  if (!applyLimiter.hit(clientIp(await headers()))) return { ok: false, code: "CONFLICT", message: "요청이 너무 많아요. 10분 뒤에 다시 시도해 주세요." };

  const parsed = ApplicationInputSchema.safeParse({ name: formData.get("name"), contact: formData.get("contact"), agree: formData.get("agree") });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0] ?? "")] = issue.message;
    return { ok: false, code: "VALIDATION", message: parsed.error.issues[0]?.message ?? "입력 값을 확인해 주세요.", fieldErrors };
  }
  const file = formData.get("file");
  if (!(file instanceof File)) return { ok: false, code: "VALIDATION", message: "지원서 파일을 골라 주세요.", fieldErrors: { file: "지원서 파일을 골라 주세요" } };
  const checked = validateApplicationFile({ name: file.name, type: file.type, size: file.size });
  if (!checked.ok) return { ok: false, code: "VALIDATION", message: checked.message, fieldErrors: { file: checked.message } };

  if (!isSheetsConfigured()) return { ok: false, code: "UPSTREAM", message: "지금은 제출을 받을 수 없어요. 문의 이메일로 보내 주세요." };
  if (!config.recruit_folder_id) {
    console.warn("[recruit] recruit_folder_id is empty — set it in /admin/settings");
    return { ok: false, code: "UPSTREAM", message: "지금은 제출을 받을 수 없어요. 문의 이메일로 보내 주세요." };
  }
  const term = config.recruit_term || "0";
  const { name, contact } = parsed.data;

  try {
    if (await hasApplicant(term, contact)) return { ok: false, code: "CONFLICT", message: "이미 접수된 연락처예요. 수정이 필요하면 문의 이메일로 알려 주세요." };
  } catch (error) {
    console.warn("[recruit] duplicate check failed", error instanceof Error ? error.message : error);
    return { ok: false, code: "UPSTREAM", message: "잠시 후 다시 시도해 주세요." };
  }

  let uploaded: { id: string; webViewLink: string };
  try {
    const folderId = await ensureChildFolder(config.recruit_folder_id, `${term}기`);
    const names = new Set(await listFolderFileNames(folderId));
    const base = applicationFileName(term, name, contact, checked.ext);
    let fileName = base;
    for (let n = 2; names.has(fileName) && n < 100; n++) fileName = base.replace(/(\.[^.]+)$/, `_${n}$1`);
    uploaded = await uploadFile({ folderId, name: fileName, mimeType: file.type, bytes: await file.arrayBuffer() });
  } catch (error) {
    console.warn("[recruit] upload failed", error instanceof Error ? error.message : error);
    return { ok: false, code: "UPSTREAM", message: "파일을 올리지 못했어요. 잠시 후 다시 시도해 주세요." };
  }

  try {
    const { id } = await appendApplicant({ term, name, contact, fileId: uploaded.id, fileUrl: uploaded.webViewLink });
    const today = todayKST();
    const { next } = scheduleStatus(parseSchedule(config.recruit_schedule, today), today);
    return { ok: true, data: { id, receipt: id.slice(-4), nextStep: next ? `${next.stage} ${next.period}` : null } };
  } catch (error) {
    console.error("[recruit] orphan file", { file_id: uploaded.id, error: error instanceof Error ? error.message : error });
    return { ok: false, code: "UPSTREAM", message: "접수 기록에 실패했어요. 파일은 올라갔으니 문의 이메일로 이름과 연락처를 알려 주세요." };
  }
}

/** ApplicationForm(useActionState)용 어댑터. */
export async function submitApplicationFormAction(_prev: ApplicationResult | null, formData: FormData): Promise<ApplicationResult> {
  return submitApplicationAction(formData);
}

export type RecruitAlertState = ActionResult<{ added: boolean }> | null;

/** 홈 마지막 화면 소식 받기(useActionState) 어댑터. 같은 RecruitAlerts 탭에 쌓이고, 모집이 열리면 Apps Script가 안내 메일을 보낸다. */
export async function subscribeRecruitAlertStateAction(_prev: RecruitAlertState, formData: FormData): Promise<RecruitAlertState> {
  if (formData.get("agree") !== "on") return { ok: false, code: "VALIDATION", message: "개인정보 수집 · 이용에 동의해 주세요." };
  return subscribeRecruitAlertAction({ email: formData.get("email"), website: formData.get("website") });
}
