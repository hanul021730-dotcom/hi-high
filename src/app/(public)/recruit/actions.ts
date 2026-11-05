"use server";
// FN-P15 모집 알림 신청 — 인증 없는 쓰기. 봇 방지 3중: ① honeypot ② 같은 브라우저 1분 1건(쿠키) ③ IP당 10분 5건(메모리).
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { isSheetsConfigured, isProduction } from "@/lib/env";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";
import { getSiteConfig } from "@/lib/repo/config";
import { addRecruitAlert } from "@/lib/repo/recruit-alerts";
import { RECRUIT_ALERT_COOKIE, RecruitAlertInputSchema } from "@/lib/schemas/recruit";
import type { ActionResult } from "@/lib/types";

const ipLimiter = createRateLimiter({ windowMs: 10 * 60_000, max: 5 });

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

export type RecruitAlertState = ActionResult<{ added: boolean }> | null;

/** 홈 마지막 화면 소식 받기(useActionState) 어댑터. 같은 RecruitAlerts 탭에 쌓이고, 모집이 열리면 Apps Script가 안내 메일을 보낸다. */
export async function subscribeRecruitAlertStateAction(_prev: RecruitAlertState, formData: FormData): Promise<RecruitAlertState> {
  if (formData.get("agree") !== "on") return { ok: false, code: "VALIDATION", message: "개인정보 수집 · 이용에 동의해 주세요." };
  return subscribeRecruitAlertAction({ email: formData.get("email"), website: formData.get("website") });
}
