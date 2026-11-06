"use server";
// FN-A14 공지사항 관리(SCR-A10): 글쓰기 · 수정 · 내리기 · 다시 올리기. 저장은 Notices 시트 탭(지우지 않고 hidden).
// 설정 notices_on이 꺼져 있으면 보관만 — 쓰기 액션은 모두 거절한다.
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/require-admin";
import { invalidate, TAGS } from "@/lib/cache";
import { getSiteConfig } from "@/lib/repo/config";
import { saveNotice, setNoticeHidden } from "@/lib/repo/notices";
import { NoticeSaveInputSchema, SetNoticeHiddenInputSchema } from "@/lib/schemas/notice";
import type { ActionResult } from "@/lib/types";

const UPSTREAM = { ok: false as const, code: "UPSTREAM" as const, message: "시트에 저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
const OFF = { ok: false as const, code: "CONFLICT" as const, message: "공지사항이 꺼져 있어 글을 보관만 하고 있어요. 사이트 설정에서 ‘공지사항 게시판 열기’를 켜 주세요." };

function failed(label: string) {
  return (error: unknown) => {
    console.warn(`[admin:notices] ${label} failed`, error instanceof Error ? error.message : error);
    return UPSTREAM;
  };
}

/** id가 있으면 수정, 없으면 새 글. */
export async function saveNoticeAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = NoticeSaveInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: parsed.error.issues[0]?.message ?? "입력 값을 확인해 주세요." };
  if (!(await getSiteConfig()).notices_on) return OFF;
  const result = await saveNotice(parsed.data).catch(failed("save"));
  if (!result.ok) return result;
  invalidate(TAGS.notices);
  return { ok: true, data: result.data };
}

export async function setNoticeHiddenAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = SetNoticeHiddenInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: "입력 값을 확인해 주세요." };
  if (!(await getSiteConfig()).notices_on) return OFF;
  const result = await setNoticeHidden(parsed.data.id, parsed.data.hidden).catch(failed("hide"));
  if (!result.ok) return result;
  invalidate(TAGS.notices);
  return { ok: true, data: result.data };
}

// ── <form action>용 어댑터: 결과를 쿼리로 돌려보낸다(클라이언트 JS 없이 동작) ──
function back(result: ActionResult<unknown>, okMessage: string): never {
  const q = new URLSearchParams();
  if (result.ok) q.set("msg", okMessage);
  else q.set("error", result.message);
  redirect(`/admin/notices?${q.toString()}`);
}

export async function saveNoticeFormAction(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  const result = await saveNoticeAction({ ...(id ? { id } : {}), title: formData.get("title"), body: formData.get("body"), pinned: formData.get("pinned") });
  back(result, id ? "글을 고쳤어요." : "공지를 올렸어요. 공지사항 화면에 바로 보여요.");
}

export async function setNoticeHiddenFormAction(formData: FormData): Promise<void> {
  const hidden = formData.get("hidden") === "true";
  back(await setNoticeHiddenAction({ id: String(formData.get("id") ?? ""), hidden }), hidden ? "글을 내렸어요. 다시 올리기로 되살릴 수 있어요." : "글을 다시 올렸어요.");
}
