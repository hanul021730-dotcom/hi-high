"use server";
// FN-A09 한마디 관리: 숨기기 · 되살리기 · 메모 (DSGN-03 §2.6)
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/require-admin";
import { invalidate, TAGS } from "@/lib/cache";
import { saveVoiceNote, setVoiceHidden } from "@/lib/repo/voices";
import { SaveVoiceNoteInputSchema, SetVoiceHiddenInputSchema } from "@/lib/schemas/voice";
import type { ActionResult } from "@/lib/types";

export async function setVoiceHiddenAction(input: unknown): Promise<ActionResult<{ hidden: boolean }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = SetVoiceHiddenInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: "입력 값을 확인해 주세요." };
  const result = await setVoiceHidden(parsed.data.id, parsed.data.hidden);
  if (!result.ok) return result;
  invalidate(TAGS.voices);
  return { ok: true, data: { hidden: parsed.data.hidden } };
}

export async function saveVoiceNoteAction(input: unknown): Promise<ActionResult> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = SaveVoiceNoteInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: parsed.error.issues[0]?.message ?? "입력 값을 확인해 주세요." };
  const result = await saveVoiceNote(parsed.data.id, parsed.data.note);
  if (!result.ok) return result;
  return { ok: true };
}

function backTo(formData: FormData, q: URLSearchParams): never {
  q.set("scope", String(formData.get("scope") ?? "staff"));
  q.set("month", String(formData.get("month") ?? ""));
  redirect(`/admin/voice?${q.toString()}`);
}

/** 관리 화면 <form> 어댑터 — 결과를 쿼리로 돌려준다(클라이언트 JS 없이 동작). */
export async function setVoiceHiddenFormAction(formData: FormData): Promise<void> {
  const result = await setVoiceHiddenAction({ id: String(formData.get("id") ?? ""), hidden: formData.get("hidden") === "true" });
  const q = new URLSearchParams();
  if (result.ok) q.set("msg", result.data?.hidden ? "숨겼어요. 벽에서 바로 사라져요." : "되살렸어요.");
  else q.set("error", result.message);
  backTo(formData, q);
}

export async function saveVoiceNoteFormAction(formData: FormData): Promise<void> {
  const result = await saveVoiceNoteAction({ id: String(formData.get("id") ?? ""), note: String(formData.get("note") ?? "") });
  const q = new URLSearchParams();
  if (result.ok) q.set("msg", "메모를 저장했어요.");
  else q.set("error", result.message);
  backTo(formData, q);
}
