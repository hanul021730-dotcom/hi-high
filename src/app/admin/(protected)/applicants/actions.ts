"use server";
// FN-A11 지원자 관리: 상태 · 메모 · 30일 삭제 (DSGN-03 §2.9). 첫 줄 requireAdmin → zod → repo.
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/require-admin";
import { invalidate, TAGS } from "@/lib/cache";
import { todayKST } from "@/lib/format";
import { purgeApplicants, saveApplicantNote, setApplicantStatus } from "@/lib/repo/applicants";
import { getSiteConfig, setConfigValue } from "@/lib/repo/config";
import { addDays, parseSchedule, PurgeApplicantsInputSchema, SaveApplicantNoteInputSchema, scheduleEndDate, SetApplicantStatusInputSchema } from "@/lib/schemas/applicant";
import type { ActionResult } from "@/lib/types";

export async function setApplicantStatusAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = SetApplicantStatusInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: "입력 값을 확인해 주세요." };
  return setApplicantStatus(parsed.data.id, parsed.data.status);
}

export async function saveApplicantNoteAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = SaveApplicantNoteInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: parsed.error.issues[0]?.message ?? "입력 값을 확인해 주세요." };
  return saveApplicantNote(parsed.data.id, parsed.data.note);
}

/** 모집 종료 + 30일이 지나야 가능. 현재 모집 중인 기수는 거절. 끝나면 Config recruit_purged_{기수}=TRUE. */
export async function purgeApplicantsAction(input: unknown): Promise<ActionResult<{ purged: number; failed: number }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = PurgeApplicantsInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: "입력 값을 확인해 주세요." };
  const { term } = parsed.data;
  const config = await getSiteConfig();
  const today = todayKST();
  if (term === config.recruit_term) {
    if (config.recruit_on) return { ok: false, code: "VALIDATION", message: "지금 모집 중인 기수예요. 모집을 닫고 30일 뒤에 삭제할 수 있어요." };
    const end = scheduleEndDate(parseSchedule(config.recruit_schedule, today));
    if (end && addDays(end, 30) > today) return { ok: false, code: "VALIDATION", message: `모집 종료 + 30일(${addDays(end, 30)}) 뒤에 삭제할 수 있어요.` };
  }
  const result = await purgeApplicants(term);
  if (!result.ok) return result;
  if (result.data.failed === 0) {
    await setConfigValue(`recruit_purged_${term}`, "TRUE");
    invalidate(TAGS.config);
  }
  return result;
}

function backTo(formData: FormData, q: URLSearchParams): never {
  q.set("term", String(formData.get("term") ?? ""));
  q.set("status", String(formData.get("status_filter") ?? "all"));
  redirect(`/admin/applicants?${q.toString()}`);
}

/** <form> 어댑터 — 결과를 쿼리로 돌려준다(클라이언트 JS 없이 동작). */
export async function setApplicantStatusFormAction(formData: FormData): Promise<void> {
  const result = await setApplicantStatusAction({ id: String(formData.get("id") ?? ""), status: String(formData.get("status") ?? "") });
  const q = new URLSearchParams();
  if (result.ok) q.set("msg", "상태를 바꿨어요.");
  else q.set("error", result.message);
  backTo(formData, q);
}

export async function saveApplicantNoteFormAction(formData: FormData): Promise<void> {
  const result = await saveApplicantNoteAction({ id: String(formData.get("id") ?? ""), note: String(formData.get("note") ?? "") });
  const q = new URLSearchParams();
  if (result.ok) q.set("msg", "메모를 저장했어요.");
  else q.set("error", result.message);
  backTo(formData, q);
}

export async function purgeApplicantsFormAction(formData: FormData): Promise<void> {
  const result = await purgeApplicantsAction({ term: String(formData.get("term") ?? "") });
  const q = new URLSearchParams();
  if (result.ok) q.set("msg", result.data ? `${result.data.purged}건의 파일 · 이름 · 연락처 · 링크를 지웠어요.${result.data.failed ? ` 파일 삭제 실패 ${result.data.failed}건은 다시 실행해 주세요.` : ""}` : "삭제했어요.");
  else q.set("error", result.message);
  backTo(formData, q);
}
