"use server";
// FN-A08a 자료함(양식함) 편집: 양식 추가 · 수정 · 보관/되살리기. 저장은 Templates 시트 탭.
// FN-A08b 폴더별 메모 쓰기 · 수정 · 보관/되살리기. 저장은 Notes 시트 탭.
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/require-admin";
import { invalidate, TAGS } from "@/lib/cache";
import { saveNote, setNoteArchived } from "@/lib/repo/notes";
import { saveTemplate, setTemplateArchived } from "@/lib/repo/templates";
import { RESOURCE_TAB_CATEGORIES } from "@/lib/schemas/common";
import { NoteSaveInputSchema, SetNoteArchivedInputSchema } from "@/lib/schemas/note";
import { SetTemplateArchivedInputSchema, TemplateSaveInputSchema } from "@/lib/schemas/others";
import type { ActionResult } from "@/lib/types";

/** 첫 줄 requireAdmin → zod → repo → invalidate. id가 있으면 수정, 없으면 추가. */
export async function saveTemplateAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = TemplateSaveInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: parsed.error.issues[0]?.message ?? "입력 값을 확인해 주세요." };
  const result = await saveTemplate(parsed.data);
  if (!result.ok) return result;
  invalidate(TAGS.templates);
  return { ok: true, data: result.data };
}

/** archived=true 보관, false 되살리기. archived 셀만 갱신한다. */
export async function archiveTemplateAction(input: unknown): Promise<ActionResult<{ id: string }>> {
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

/** open = 돌아갔을 때 펼쳐 둘 폴더 이름(방금 저장한 폴더가 접혀 있지 않게). */
function back(tab: string, result: ActionResult<unknown>, okMessage: string, open = ""): never {
  const q = new URLSearchParams();
  q.set("tab", tab === "resources" ? "resources" : "forms");
  if (open) q.set("open", open);
  if (result.ok) q.set("msg", okMessage);
  else q.set("error", result.message);
  redirect(`/admin/resources?${q.toString()}`);
}

function fields(formData: FormData) {
  const text = (name: string) => String(formData.get(name) ?? "");
  const id = text("id");
  return {
    ...(id ? { id } : {}),
    // 폴더: 새 폴더 이름이 있으면 그것, 없으면 드롭다운 선택값
    category: text("categoryNew").trim() || text("categoryPick"),
    title: text("title"),
    description: text("description"),
    kind: text("kind"),
    url: text("url"),
    copyUrl: text("copyUrl"),
    ownerDept: text("ownerDept"),
    order: text("order"),
  };
}

export async function saveTemplateFormAction(formData: FormData): Promise<void> {
  const editing = String(formData.get("id") ?? "") !== "";
  const input = fields(formData);
  // 추가 탭에서 저장하면 그 폴더가 보이는 탭(자료 분류면 자료, 아니면 양식함)으로 돌아간다
  const requested = String(formData.get("tab") ?? "forms");
  const tab = requested === "add" || !editing ? ((RESOURCE_TAB_CATEGORIES as readonly string[]).includes(input.category) && input.category !== "에이전트" ? "resources" : "forms") : requested;
  back(tab, await saveTemplateAction(input), editing ? "수정했어요." : "저장했어요. 드라이브 templates/폴더명/ 에 파일이 있는지 확인해 주세요.", input.category);
}

export async function archiveTemplateFormAction(formData: FormData): Promise<void> {
  const archived = String(formData.get("archived") ?? "true") === "true";
  back(String(formData.get("tab") ?? "forms"), await archiveTemplateAction({ id: String(formData.get("id") ?? ""), archived }), archived ? "보관했어요. 아래 ‘보관함’에서 되살릴 수 있어요." : "되살렸어요.");
}

// ── 폴더별 메모 (FN-A08b) ──

export async function saveNoteAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = NoteSaveInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: parsed.error.issues[0]?.message ?? "입력 값을 확인해 주세요." };
  const result = await saveNote(parsed.data);
  if (!result.ok) return result;
  invalidate(TAGS.templates);
  return { ok: true, data: result.data };
}

export async function archiveNoteAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = SetNoteArchivedInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: "입력 값을 확인해 주세요." };
  const result = await setNoteArchived(parsed.data.id, parsed.data.archived);
  if (!result.ok) return result;
  invalidate(TAGS.templates);
  return { ok: true, data: result.data };
}

export async function saveNoteFormAction(formData: FormData): Promise<void> {
  const text = (name: string) => String(formData.get(name) ?? "");
  const id = text("id");
  const category = text("categoryNew").trim() || text("categoryPick");
  const result = await saveNoteAction({ ...(id ? { id } : {}), category, title: text("title"), body: text("body") });
  // 메모를 쓴 탭(양식함 · 자료)으로 돌아가고 그 폴더를 펼쳐 둔다
  back(text("tab"), result, id ? "메모를 고쳤어요." : "메모를 저장했어요.", category);
}

export async function archiveNoteFormAction(formData: FormData): Promise<void> {
  const archived = String(formData.get("archived") ?? "true") === "true";
  back(String(formData.get("tab") ?? "forms"), await archiveNoteAction({ id: String(formData.get("id") ?? ""), archived }), archived ? "메모를 보관했어요. 아래 ‘보관함’에서 되살릴 수 있어요." : "메모를 되살렸어요.", String(formData.get("folder") ?? ""));
}
