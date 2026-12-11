"use server";
// FN-P15a 지원서 사이트 제출 — 인증 없는 쓰기. (모집 알림 이메일 신청은 2026-11-15 삭제: 카카오톡 채널로 대체)
// 지원서 파일은 이 서버를 거치지 않는다: ① prepare(검증 · 업로드 주소 발급) → ② 브라우저가 저장소(S3)로 직접 PUT → ③ complete(접수 기록).
// 봇 방지: ① honeypot ② IP당 10분 10건. 파일 내용 · 서명 주소 · 접수표는 로그에 남기지 않는다.
import { headers } from "next/headers";
import { after } from "next/server";
import { isRecruitStorageConfigured, isSheetsConfigured } from "@/lib/env";
import { todayKST } from "@/lib/format";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";
import { isRecruitOpen } from "@/lib/recruit-status";
import { copyApplicantToDrive, createApplicationUpload, registerApplicant } from "@/lib/repo/applicants";
import { getSiteConfig } from "@/lib/repo/config";
import { ApplicationInputSchema, parseSchedule, scheduleStatus, validateApplicationFile } from "@/lib/schemas/applicant";
import { signTicket, verifyTicket } from "@/lib/recruit-ticket";
import type { ActionResult } from "@/lib/types";

// ── FN-P15a 지원서 제출: prepare → (브라우저가 저장소로 직접 업로드) → complete ──
const UNAVAILABLE = "지금은 제출을 받을 수 없어요. 문의 이메일로 보내 주세요.";
// 학교 와이파이 · 설명회처럼 IP를 같이 쓰는 자리에서도 막히지 않게 10건
// 임시(2026-12-11): 부하 시험 동안만 40. 시험이 끝나면 10으로 되돌린다.
const applyLimiter = createRateLimiter({ windowMs: 10 * 60_000, max: 40 });

export type PrepareApplicationResult = ActionResult<{ skip: true } | { skip: false; ticket: string; uploadUrl: string; uploadHeaders: Record<string, string> }>;
export type CompleteApplicationResult = ActionResult<{ id: string; receipt: string; nextStep: string | null }>;

/**
 * 1단계. 순서: honeypot → 모집 중(스위치 + 서류 접수 기간) · 폴백 아님 → IP 10분 10건 → 이름 · 연락처 · 동의 검증 → 파일 이름 · 형식 · 크기 검증 →
 * 저장소 · 시트 연결 확인 → 업로드 주소(10분) + 접수표(15분) 발급. 파일 자체는 받지 않는다.
 */
export async function prepareApplicationAction(input: unknown): Promise<PrepareApplicationResult> {
  const record = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  if (String(record.website ?? "") !== "") return { ok: true, data: { skip: true } };

  const config = await getSiteConfig();
  if (!isRecruitOpen(config, todayKST())) return { ok: false, code: "VALIDATION", message: "지금은 모집 기간이 아니에요." };
  if (config.recruit_form_url) return { ok: false, code: "VALIDATION", message: "지금은 구글폼으로 제출을 받고 있어요. 페이지의 버튼을 눌러 주세요." };
  if (!applyLimiter.hit(clientIp(await headers()))) return { ok: false, code: "CONFLICT", message: "요청이 너무 많아요. 10분 뒤에 다시 시도해 주세요." };

  const parsed = ApplicationInputSchema.safeParse({ name: record.name, contact: record.contact, agree: record.agree });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0] ?? "")] = issue.message;
    return { ok: false, code: "VALIDATION", message: parsed.error.issues[0]?.message ?? "입력 값을 확인해 주세요.", fieldErrors };
  }
  const fileName = typeof record.fileName === "string" ? record.fileName.slice(0, 200) : "";
  const fileType = typeof record.fileType === "string" ? record.fileType.slice(0, 120) : "";
  const fileSize = typeof record.fileSize === "number" && Number.isInteger(record.fileSize) ? record.fileSize : 0;
  const checked = validateApplicationFile({ name: fileName, type: fileType, size: fileSize });
  if (!checked.ok) return { ok: false, code: "VALIDATION", message: checked.message, fieldErrors: { file: checked.message } };

  if (!isSheetsConfigured()) return { ok: false, code: "UPSTREAM", message: UNAVAILABLE };
  if (!isRecruitStorageConfigured()) {
    console.warn("[recruit] storage is not configured — set RECRUIT_S3_* in Vercel");
    return { ok: false, code: "UPSTREAM", message: UNAVAILABLE };
  }

  const term = config.recruit_term || "0";
  const { name, contact } = parsed.data;
  try {
    const upload = await createApplicationUpload({ term, name, contact, ext: checked.ext, contentType: fileType, size: fileSize });
    const ticket = await signTicket({ term, name, contact, key: upload.key, size: fileSize });
    return { ok: true, data: { skip: false, ticket, uploadUrl: upload.url, uploadHeaders: upload.headers } };
  } catch (error) {
    console.warn("[recruit] prepare failed", error instanceof Error ? error.message : error);
    return { ok: false, code: "UPSTREAM", message: "잠시 후 다시 시도해 주세요." };
  }
}

/**
 * 3단계. 접수표 확인 → 저장소에 파일이 신고한 크기로 올라왔는지 확인 → 같은 기수 · 연락처 중복 확인 → Applicants 행 추가.
 * 같은 접수표로 다시 불러도 한 번만 접수된다. 중복 연락처면 방금 올린 파일은 지운다.
 */
export async function completeApplicationAction(input: unknown): Promise<CompleteApplicationResult> {
  const record = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const ticket = await verifyTicket(record.ticket).catch(() => null);
  if (!ticket) return { ok: false, code: "VALIDATION", message: "제출 시간이 지났어요. 다시 제출해 주세요." };
  if (!isSheetsConfigured() || !isRecruitStorageConfigured()) return { ok: false, code: "UPSTREAM", message: UNAVAILABLE };

  try {
    const result = await registerApplicant(ticket);
    if (result.status === "missing") return { ok: false, code: "VALIDATION", message: "파일이 올라오지 않았어요. 다시 제출해 주세요." };
    if (result.status === "size-mismatch") return { ok: false, code: "VALIDATION", message: "파일이 온전히 올라오지 않았어요. 다시 제출해 주세요." };
    if (result.status === "duplicate") return { ok: false, code: "CONFLICT", message: "이미 접수된 연락처예요. 수정이 필요하면 문의 이메일로 알려 주세요." };
    // 드라이브 지원서 폴더로 복사: 지원자를 기다리게 하지 않도록 응답을 보낸 뒤에 한다. 실패해도 접수는 유효하고, 운영진 화면에서 다시 복사할 수 있다.
    if (result.status === "created") {
      const applicantId = result.id;
      after(async () => {
        await copyApplicantToDrive(applicantId);
      });
    }
    const today = todayKST();
    const config = await getSiteConfig();
    const { next } = scheduleStatus(parseSchedule(config.recruit_schedule, today), today);
    return { ok: true, data: { id: result.id, receipt: result.id.slice(-4), nextStep: next ? `${next.stage} ${next.period}` : null } };
  } catch (error) {
    // 파일은 저장소에 있는데 접수 기록이 없다 → 운영진이 수동 등록(런북). 키만 남기고 이름 · 연락처는 남기지 않는다.
    console.error("[recruit] orphan file", { key: ticket.key, error: error instanceof Error ? error.message : error });
    return { ok: false, code: "UPSTREAM", message: "접수 기록에 실패했어요. 파일은 올라갔으니 문의 이메일로 이름과 연락처를 알려 주세요." };
  }
}
