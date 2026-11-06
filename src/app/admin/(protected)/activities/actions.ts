"use server";
// FN-A04 공개 전환 · FN-A07 즉시 반영 (DSGN-03 §2.3 · 2.5)
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/require-admin";
import { ALL_TAGS, invalidate, TAGS } from "@/lib/cache";
import { setActivityInstagramUrl, setActivityPublished } from "@/lib/repo/activities";
import { SetInstagramUrlInputSchema, SetPublishedInputSchema } from "@/lib/schemas/activity";
import type { ActionResult } from "@/lib/types";

export async function setActivityPublishedAction(input: unknown): Promise<ActionResult<{ id: string; published: boolean }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;

  const parsed = SetPublishedInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: "입력 값을 확인해 주세요." };
  if (parsed.data.published && !parsed.data.faceCheckConfirmed) {
    return { ok: false, code: "VALIDATION", message: "얼굴 가림 · 동의 확인에 체크해 주세요.", fieldErrors: { faceCheckConfirmed: "필수" } };
  }

  const result = await setActivityPublished(parsed.data);
  if (!result.ok) return result;

  invalidate(TAGS.activities, TAGS.drive);
  return { ok: true, data: result.data };
}

/** 검수 화면의 <form>이 부르는 어댑터: 결과를 쿼리로 돌려보낸다(클라이언트 JS 없이 동작). */
export async function setPublishedFormAction(formData: FormData): Promise<void> {
  const tab = String(formData.get("tab") ?? "pending");
  const result = await setActivityPublishedAction({
    id: String(formData.get("id") ?? ""),
    published: formData.get("published") === "true",
    faceCheckConfirmed: formData.get("faceCheckConfirmed") === "on",
  });
  const q = new URLSearchParams({ tab });
  if (result.ok) q.set("msg", result.data?.published ? "공개했어요. 사이트에 바로 반영돼요." : "비공개로 바꿨어요.");
  else q.set("error", result.message);
  redirect(`/admin/activities?${q.toString()}`);
}

/** FN-P18 인스타그램 게시물 링크 저장(빈 값 = 지우기). */
export async function setActivityInstagramUrlAction(input: unknown): Promise<ActionResult<{ id: string; instagramUrl: string | null }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = SetInstagramUrlInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: parsed.error.issues[0]?.message ?? "입력 값을 확인해 주세요." };
  const result = await setActivityInstagramUrl(parsed.data);
  if (!result.ok) return result;
  invalidate(TAGS.activities);
  return { ok: true, data: result.data };
}

export async function setInstagramUrlFormAction(formData: FormData): Promise<void> {
  const tab = String(formData.get("tab") ?? "published");
  const result = await setActivityInstagramUrlAction({ id: String(formData.get("id") ?? ""), instagramUrl: String(formData.get("instagramUrl") ?? "") });
  const q = new URLSearchParams({ tab });
  if (result.ok) q.set("msg", result.data?.instagramUrl ? "인스타그램 링크를 저장했어요. 갤러리에 바로 반영돼요." : "인스타그램 링크를 지웠어요.");
  else q.set("error", result.message);
  redirect(`/admin/activities?${q.toString()}`);
}

export async function revalidateAllAction(): Promise<void> {
  const auth = await requireAdmin();
  if (!auth.ok) redirect("/admin/login");
  invalidate(...ALL_TAGS);
  redirect("/admin/settings?msg=" + encodeURIComponent("사이트에 바로 반영했어요."));
}
