"use server";
// FN-A13 후기 관리(2026-11-18부터 사이트 설정 SCR-A03의 '후기' 칸, BL-74): 추가 · 내리기 · 되살리기. 저장은 Reviews 시트 탭(지우지 않고 hidden).
// 2026-11-20(BL-78): 활동 후기 — 봉사 · 버킷 + 활동 이름(선택) + 가린 이름 + 기수(선택).
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/require-admin";
import { invalidate, TAGS } from "@/lib/cache";
import { addReview, deleteReview, setReviewHidden } from "@/lib/repo/reviews";
import { DeleteReviewInputSchema, ReviewInputSchema, SetReviewHiddenInputSchema } from "@/lib/schemas/review";
import type { ActionResult } from "@/lib/types";

export async function addReviewAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = ReviewInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: parsed.error.issues[0]?.message ?? "입력 값을 확인해 주세요." };
  const result = await addReview(parsed.data).catch((error: unknown) => {
    console.warn("[admin:reviews] add failed", error);
    return { ok: false as const, code: "UPSTREAM" as const, message: "시트에 저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  });
  if (!result.ok) return result;
  invalidate(TAGS.reviews);
  return { ok: true, data: result.data };
}

export async function setReviewHiddenAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = SetReviewHiddenInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: "입력 값을 확인해 주세요." };
  const result = await setReviewHidden(parsed.data.id, parsed.data.hidden).catch((error: unknown) => {
    console.warn("[admin:reviews] hide failed", error);
    return { ok: false as const, code: "UPSTREAM" as const, message: "시트에 저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  });
  if (!result.ok) return result;
  invalidate(TAGS.reviews);
  return { ok: true, data: result.data };
}

// ── <form action>용 어댑터: 결과를 쿼리로 돌려보낸다(클라이언트 JS 없이 동작) ──
function back(result: ActionResult<unknown>, okMessage: string): never {
  const q = new URLSearchParams();
  if (result.ok) q.set("msg", okMessage);
  else q.set("error", result.message);
  q.set("from", "reviews");
  redirect(`/admin/settings?${q.toString()}#set-reviews`);
}

export async function addReviewFormAction(formData: FormData): Promise<void> {
  back(
    await addReviewAction({ kind: formData.get("kind"), activity: formData.get("activity") ?? "", name: formData.get("name"), term: formData.get("term"), body: formData.get("body") }),
    "후기를 추가했어요. 홈 후기 띠에 바로 나와요.",
  );
}

export async function setReviewHiddenFormAction(formData: FormData): Promise<void> {
  const hidden = formData.get("hidden") === "true";
  back(await setReviewHiddenAction({ id: String(formData.get("id") ?? ""), hidden }), hidden ? "후기를 내렸어요. 되살리기로 다시 올릴 수 있어요." : "후기를 다시 올렸어요.");
}

/** 완전히 삭제(되돌릴 수 없음). 화면에서는 [삭제]를 펼쳐 한 번 더 누르게 한다. */
export async function deleteReviewAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = DeleteReviewInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: "입력 값을 확인해 주세요." };
  const result = await deleteReview(parsed.data.id).catch((error: unknown) => {
    console.warn("[admin:reviews] delete failed", error);
    return { ok: false as const, code: "UPSTREAM" as const, message: "시트에서 지우지 못했어요. 잠시 후 다시 시도해 주세요." };
  });
  if (!result.ok) return result;
  invalidate(TAGS.reviews);
  return { ok: true, data: result.data };
}

export async function deleteReviewFormAction(formData: FormData): Promise<void> {
  back(await deleteReviewAction({ id: String(formData.get("id") ?? "") }), "후기를 삭제했어요.");
}
