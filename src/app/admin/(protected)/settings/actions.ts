"use server";
// FN-A06 사이트 설정 저장 (DSGN-03 §2.4): 허용 키만, 바뀐 값만 셀 갱신
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/require-admin";
import { invalidate, TAGS } from "@/lib/cache";
import { saveSettings } from "@/lib/repo/config";
import { SETTINGS_KEYS, SettingsInputSchema } from "@/lib/schemas/config";
import type { ActionResult } from "@/lib/types";

export async function saveSettingsAction(input: unknown): Promise<ActionResult<{ changed: string[] }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;

  const parsed = SettingsInputSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[issue.path.join(".")] = issue.message;
    return { ok: false, code: "VALIDATION", message: "입력 값을 확인해 주세요.", fieldErrors };
  }

  try {
    const { changed } = await saveSettings(parsed.data);
    if (changed.length) invalidate(TAGS.config);
    return { ok: true, data: { changed } };
  } catch (error) {
    console.warn("[action:saveSettings]", error instanceof Error ? error.message : error);
    return { ok: false, code: "UPSTREAM", message: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
}

/** 설정 화면의 <form> 어댑터 (클라이언트 JS 없이 동작). */
export async function saveSettingsFormAction(formData: FormData): Promise<void> {
  const input: Record<string, FormDataEntryValue | null> = {};
  for (const key of SETTINGS_KEYS) input[key] = formData.get(key);
  const result = await saveSettingsAction(input);
  const q = new URLSearchParams();
  if (result.ok) q.set("msg", result.data?.changed.length ? `저장했어요 (${result.data.changed.length}개 바뀜). 사이트에 바로 반영돼요.` : "바뀐 값이 없어요.");
  else q.set("error", result.fieldErrors ? `${result.message} ${Object.entries(result.fieldErrors).map(([k, v]) => `${k}: ${v}`).join(", ")}` : result.message);
  redirect(`/admin/settings?${q.toString()}`);
}
