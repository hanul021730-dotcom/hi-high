"use server";
// FN-A08 자료함 편집: 링크 추가 · 수정 · 보관 (양식함 · 인수인계 · 기타). 저장은 Templates 시트 탭.
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/require-admin";
import { invalidate, TAGS } from "@/lib/cache";
import { addTemplate, setTemplateArchived, updateTemplate } from "@/lib/repo/templates";
import { SetTemplateArchivedInputSchema, TemplateInputSchema, UpdateTemplateInputSchema } from "@/lib/schemas/others";
import type { ActionResult } from "@/lib/types";

export async function addTemplateAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = TemplateInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: parsed.error.issues[0]?.message ?? "입력 값을 확인해 주세요." };
  const result = await addTemplate(parsed.data);
  if (!result.ok) return result;
  invalidate(TAGS.templates);
  return { ok: true, data: result.data };
}

export async function updateTemplateAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = UpdateTemplateInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: parsed.error.issues[0]?.message ?? "입력 값을 확인해 주세요." };
  const result = await updateTemplate(parsed.data);
  if (!result.ok) return result;
  invalidate(TAGS.templates);
  return { ok: true, data: result.data };
}

export async function setTemplateArchivedAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = SetTemplateArchivedInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: "입력 값을 확인해 주세요." };
  const result = await setTemplateArchived(parsed.data.id, parsed.data.archived);
  if (!result.ok) return result;
  invalidate(TAGS.templates);
  return { ok: true, data: result.data };
}

// ── <form action>용 어댑터: 결과를 쿼리로 돌려보낸다(클라이언트 JS 없이 동작) ──

function back(group: string, result: ActionResult<unknown>, okMessage: string): never {
  const q = new URLSearchParams();
  if (result.ok) q.set("msg", okMessage);
  else q.set("error", result.message);
  redirect(`/admin/resources?${q.toString()}#group-${group}`);
}

function fields(formData: FormData) {
  return {
    category: String(formData.get("category") ?? ""),
    title: String(formData.get("title") ?? ""),
    description: String(formData.get("description") ?? ""),
    url: String(formData.get("url") ?? ""),
    copyUrl: String(formData.get("copyUrl") ?? ""),
  };
}

export async function addTemplateFormAction(formData: FormData): Promise<void> {
  const group = String(formData.get("group") ?? "etc");
  back(group, await addTemplateAction(fields(formData)), "링크를 추가했어요.");
}

export async function updateTemplateFormAction(formData: FormData): Promise<void> {
  const group = String(formData.get("group") ?? "etc");
  back(group, await updateTemplateAction({ id: String(formData.get("id") ?? ""), ...fields(formData) }), "수정했어요.");
}

export async function archiveTemplateFormAction(formData: FormData): Promise<void> {
  const group = String(formData.get("group") ?? "etc");
  back(group, await setTemplateArchivedAction({ id: String(formData.get("id") ?? ""), archived: true }), "보관했어요. 시트에서 archived를 FALSE로 바꾸면 되살아나요.");
}
