"use server";
// FN-A17 모집 첫 화면 사진(SCR-A13): 올리기 · 순서 바꾸기 · 중심점 · 삭제. 저장은 Config `recruit_hero` + 드라이브 폴더. 공개 /recruit에 바로 반영.
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/require-admin";
import { invalidate, TAGS } from "@/lib/cache";
import { addRecruitHeroPhoto, deleteRecruitHeroPhoto, moveRecruitHeroPhoto, setRecruitHeroFocus } from "@/lib/repo/recruit-hero";
import { PHOTO_UPLOAD_MAX_BYTES, PHOTO_UPLOAD_TYPES } from "@/lib/schemas/activity";
import { HeroDeleteInputSchema, HeroFocusInputSchema, HeroMoveInputSchema } from "@/lib/schemas/recruit-hero";
import type { ActionResult } from "@/lib/types";

const INVALID = { ok: false as const, code: "VALIDATION" as const, message: "입력 값을 확인해 주세요." };

/** 사진 한 장(FormData: file). 브라우저에서 1MB 이하로 줄여서 보낸다. */
export async function uploadRecruitHeroPhotoAction(formData: FormData): Promise<ActionResult> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, code: "VALIDATION", message: "사진 파일이 비어 있어요." };
  if (!(PHOTO_UPLOAD_TYPES as readonly string[]).includes(file.type)) return { ok: false, code: "VALIDATION", message: "JPG · PNG · WEBP 사진만 올릴 수 있어요." };
  if (file.size > PHOTO_UPLOAD_MAX_BYTES) return { ok: false, code: "VALIDATION", message: "사진이 너무 커요. 다시 골라 주세요." };
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const result = await addRecruitHeroPhoto({ name: `recruit_${Date.now()}.${ext}`, mimeType: file.type, bytes: await file.arrayBuffer() });
  if (!result.ok) return result;
  invalidate(TAGS.config, TAGS.drive);
  return { ok: true };
}

export async function moveRecruitHeroPhotoAction(input: unknown): Promise<ActionResult> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = HeroMoveInputSchema.safeParse(input);
  if (!parsed.success) return INVALID;
  const result = await moveRecruitHeroPhoto(parsed.data.fileId, parsed.data.dir === "up" ? -1 : 1);
  if (!result.ok) return result;
  invalidate(TAGS.config);
  return { ok: true };
}

export async function setRecruitHeroFocusAction(input: unknown): Promise<ActionResult> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = HeroFocusInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: "중심점은 0부터 100 사이로 적어 주세요." };
  const result = await setRecruitHeroFocus(parsed.data.fileId, parsed.data.x, parsed.data.y);
  if (!result.ok) return result;
  invalidate(TAGS.config);
  return { ok: true };
}

export async function deleteRecruitHeroPhotoAction(input: unknown): Promise<ActionResult<{ note?: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = HeroDeleteInputSchema.safeParse(input);
  if (!parsed.success) return INVALID;
  const result = await deleteRecruitHeroPhoto(parsed.data.fileId);
  if (!result.ok) return result;
  invalidate(TAGS.config, TAGS.drive);
  return { ok: true, data: result.data };
}

// ── <form action>용 어댑터: 결과를 쿼리로 돌려보낸다(클라이언트 JS 없이 동작) ──
function back(result: ActionResult<unknown>, okMessage: string): never {
  const q = new URLSearchParams();
  if (result.ok) q.set("msg", okMessage);
  else q.set("error", result.message);
  redirect(`/admin/recruit-photos?${q.toString()}`);
}

export async function moveRecruitHeroPhotoFormAction(formData: FormData): Promise<void> {
  back(await moveRecruitHeroPhotoAction({ fileId: formData.get("fileId"), dir: formData.get("dir") }), "순서를 바꿨어요.");
}

export async function setRecruitHeroFocusFormAction(formData: FormData): Promise<void> {
  back(await setRecruitHeroFocusAction({ fileId: formData.get("fileId"), x: formData.get("x"), y: formData.get("y") }), "중심점을 저장했어요.");
}

export async function deleteRecruitHeroPhotoFormAction(formData: FormData): Promise<void> {
  const result = await deleteRecruitHeroPhotoAction({ fileId: formData.get("fileId") });
  back(result, (result.ok && result.data?.note) || "사진을 지웠어요.");
}
