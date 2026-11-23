"use server";
// FN-A19 인사이트: 지난 기수 지원자 수 저장(Config applicant_counts). 클라이언트 JS 없이 <form>으로.
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/require-admin";
import { invalidate, TAGS } from "@/lib/cache";
import { saveApplicantCounts } from "@/lib/repo/insights";
import { ApplicantCountsInputSchema } from "@/lib/schemas/insights";

export async function saveApplicantCountsFormAction(formData: FormData): Promise<void> {
  const auth = await requireAdmin();
  if (!auth.ok) redirect("/admin/login");

  const q = new URLSearchParams();
  const parsed = ApplicantCountsInputSchema.safeParse({ applicant_counts: formData.get("applicant_counts") ?? "" });
  if (!parsed.success) {
    q.set("error", parsed.error.issues[0]?.message ?? "입력 값을 확인해 주세요.");
    redirect(`/admin/insights?${q.toString()}#applicants`);
  }
  try {
    const result = await saveApplicantCounts(parsed.data.applicant_counts);
    if (!result.ok) q.set("error", result.message);
    else {
      if (result.changed) invalidate(TAGS.config);
      q.set("msg", result.changed ? "지원자 수를 저장했어요." : "바뀐 값이 없어요.");
    }
  } catch (error) {
    console.warn("[action:saveApplicantCounts]", error instanceof Error ? error.message : error);
    q.set("error", "저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
  }
  redirect(`/admin/insights?${q.toString()}#applicants`);
}
