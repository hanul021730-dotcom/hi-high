"use server";
// FN-A15 FAQ 관리(SCR-A11): 질문 추가 · 수정 · 공개/숨김 · 삭제 · 기본 문항 넣기. 저장은 Faq 시트 탭.
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/require-admin";
import { invalidate, TAGS } from "@/lib/cache";
import { deleteFaq, importDefaultFaq, saveFaq, setFaqPublished } from "@/lib/repo/faq";
import { DeleteFaqInputSchema, FaqSaveInputSchema, SetFaqPublishedInputSchema } from "@/lib/schemas/faq";
import type { ActionResult } from "@/lib/types";

const UPSTREAM = { ok: false as const, code: "UPSTREAM" as const, message: "시트에 저장하지 못했어요. 잠시 후 다시 시도해 주세요." };

function failed(label: string) {
  return (error: unknown) => {
    console.warn(`[admin:faq] ${label} failed`, error instanceof Error ? error.message : error);
    return UPSTREAM;
  };
}

/** id가 있으면 수정, 없으면 추가. */
export async function saveFaqAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = FaqSaveInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: parsed.error.issues[0]?.message ?? "입력 값을 확인해 주세요." };
  const result = await saveFaq(parsed.data).catch(failed("save"));
  if (!result.ok) return result;
  invalidate(TAGS.faq);
  return { ok: true, data: result.data };
}

export async function setFaqPublishedAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = SetFaqPublishedInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: "입력 값을 확인해 주세요." };
  const result = await setFaqPublished(parsed.data.id, parsed.data.published).catch(failed("publish"));
  if (!result.ok) return result;
  invalidate(TAGS.faq);
  return { ok: true, data: result.data };
}

/** 시트에서 행을 지운다(되돌릴 수 없음). */
export async function deleteFaqAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = DeleteFaqInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: "입력 값을 확인해 주세요." };
  const result = await deleteFaq(parsed.data.id).catch(failed("delete"));
  if (!result.ok) return result;
  invalidate(TAGS.faq);
  return { ok: true, data: result.data };
}

/** 문항이 하나도 없을 때 내장 기본 문항을 한 번에 넣는다. */
export async function importDefaultFaqAction(): Promise<ActionResult<{ count: number }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const result = await importDefaultFaq().catch(failed("import"));
  if (!result.ok) return result;
  invalidate(TAGS.faq);
  return { ok: true, data: result.data };
}

// ── <form action>용 어댑터: 결과를 쿼리로 돌려보낸다(클라이언트 JS 없이 동작) ──
function back(result: ActionResult<unknown>, okMessage: string): never {
  const q = new URLSearchParams();
  if (result.ok) q.set("msg", okMessage);
  else q.set("error", result.message);
  redirect(`/admin/faq?${q.toString()}`);
}

export async function saveFaqFormAction(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  const result = await saveFaqAction({
    ...(id ? { id } : {}),
    category: formData.get("category"),
    question: formData.get("question"),
    answer: formData.get("answer"),
    order: formData.get("order"),
    published: formData.get("published"),
  });
  back(result, id ? "고쳤어요. 공개 화면에 바로 반영돼요." : "질문을 추가했어요.");
}

export async function setFaqPublishedFormAction(formData: FormData): Promise<void> {
  const published = formData.get("published") === "true";
  back(await setFaqPublishedAction({ id: String(formData.get("id") ?? ""), published }), published ? "다시 공개했어요." : "숨겼어요. 공개 화면에서 사라지고 여기에는 남아 있어요.");
}

export async function deleteFaqFormAction(formData: FormData): Promise<void> {
  back(await deleteFaqAction({ id: String(formData.get("id") ?? "") }), "질문을 지웠어요.");
}

export async function importDefaultFaqFormAction(): Promise<void> {
  const result = await importDefaultFaqAction();
  back(result, `기본 문항 ${result.ok ? (result.data?.count ?? 0) : 0}개를 넣었어요. 답변이 ‘.’인 문항을 채워 주세요.`);
}
