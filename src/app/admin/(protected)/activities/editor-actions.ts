"use server";
// FN-A11 운영진 활동 작성 · 수정 · 사진 (SCR-A07). 순서: requireAdmin → zod → repo → invalidate (CLAUDE.md 4)
import { requireAdmin } from "@/lib/auth/require-admin";
import { invalidate, TAGS } from "@/lib/cache";
import { createActivityRow, getActivityForAdmin, setActivityCover, updateActivityRow } from "@/lib/repo/activities";
import {
  createActivityFolder,
  importInstagramPhotos,
  isInstagramPhotoName,
  listPhotosForAdmin,
  MAX_PHOTOS,
  moveActivityFolder,
  trashActivityPhoto,
  uploadActivityPhoto,
} from "@/lib/repo/uploads";
import {
  ACTIVITY_ID_RE,
  ActivityPhotoRefSchema,
  CreateActivityInputSchema,
  photoFileName,
  PHOTO_UPLOAD_MAX_BYTES,
  PHOTO_UPLOAD_TYPES,
  SetCoverInputSchema,
  UpdateActivityInputSchema,
} from "@/lib/schemas/activity";
import type { ActionResult } from "@/lib/types";
import { z } from "zod";

function validation(error: z.ZodError): ActionResult<never> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    fieldErrors[key] ??= issue.message;
  }
  return { ok: false, code: "VALIDATION", message: error.issues[0]?.message ?? "입력 값을 확인해 주세요.", fieldErrors };
}

/** 새 활동: 드라이브 폴더 → 시트 행. 사진 · 인스타 사진 가져오기는 이어서 따로 부른다(요청 하나가 1MB를 넘지 않게). */
export async function createActivityAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = CreateActivityInputSchema.safeParse(input);
  if (!parsed.success) return validation(parsed.error);
  const v = parsed.data;

  const folder = await createActivityFolder(v.dept, v.date, v.title);
  if (!folder.ok) return folder;
  const row = await createActivityRow(v, folder.data);
  if (!row.ok) return row;
  invalidate(TAGS.activities, TAGS.drive);
  return { ok: true, data: row.data };
}

/** 글 수정. 부서가 바뀌면 드라이브 폴더도 새 부서 폴더로 옮긴다(실패해도 저장은 유지). */
export async function updateActivityAction(input: unknown): Promise<ActionResult<{ id: string; note?: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = UpdateActivityInputSchema.safeParse(input);
  if (!parsed.success) return validation(parsed.error);
  const result = await updateActivityRow(parsed.data);
  if (!result.ok) return result;
  let note: string | undefined;
  if (result.data.previousDept !== parsed.data.dept) {
    const moved = await moveActivityFolder(result.data.folderId, parsed.data.dept);
    if (!moved.ok) note = "글은 저장했어요. 드라이브 폴더는 옮기지 못했지만 사이트 표시는 문제없어요.";
  }
  invalidate(TAGS.activities, TAGS.drive);
  return { ok: true, data: { id: parsed.data.id, note } };
}

/** 사진 한 장. <form>/FormData: id · order · file. 파일은 브라우저에서 줄여서 보낸다. */
export async function uploadActivityPhotoAction(formData: FormData): Promise<ActionResult<{ fileId: string; name: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const id = String(formData.get("id") ?? "");
  const order = Number(formData.get("order") ?? 1);
  const file = formData.get("file");
  if (!ACTIVITY_ID_RE.test(id)) return { ok: false, code: "VALIDATION", message: "활동을 찾을 수 없어요." };
  if (!(file instanceof File) || file.size === 0) return { ok: false, code: "VALIDATION", message: "사진 파일이 비어 있어요." };
  if (!(PHOTO_UPLOAD_TYPES as readonly string[]).includes(file.type)) return { ok: false, code: "VALIDATION", message: "JPG · PNG · WEBP 사진만 올릴 수 있어요." };
  if (file.size > PHOTO_UPLOAD_MAX_BYTES) return { ok: false, code: "VALIDATION", message: "사진이 너무 커요. 다시 골라 주세요." };

  const activity = await getActivityForAdmin(id);
  if (!activity) return { ok: false, code: "NOT_FOUND", message: "활동을 찾을 수 없어요. 새로고침해 주세요." };
  const existing = await listPhotosForAdmin(activity.folderId);
  if (existing.length >= MAX_PHOTOS) return { ok: false, code: "CONFLICT", message: `사진은 활동당 ${MAX_PHOTOS}장까지예요.` };

  const name = photoFileName(Number.isFinite(order) ? order : existing.length + 1, file.name, file.type);
  const saved = await uploadActivityPhoto(activity.folderId, { name, mimeType: file.type, bytes: await file.arrayBuffer() });
  if (!saved.ok) return saved;
  invalidate(TAGS.drive);
  return { ok: true, data: saved.data };
}

/** 대표 사진 지정(폴더 안의 파일 이름만 허용). */
export async function setActivityCoverAction(input: unknown): Promise<ActionResult> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = SetCoverInputSchema.safeParse(input);
  if (!parsed.success) return validation(parsed.error);
  const activity = await getActivityForAdmin(parsed.data.id);
  if (!activity) return { ok: false, code: "NOT_FOUND", message: "활동을 찾을 수 없어요. 새로고침해 주세요." };
  const photos = await listPhotosForAdmin(activity.folderId);
  if (!photos.some((p) => p.name === parsed.data.fileName)) return { ok: false, code: "NOT_FOUND", message: "사진이 아직 드라이브에 보이지 않아요. 잠시 후 다시 눌러 주세요." };
  const result = await setActivityCover(parsed.data.id, parsed.data.fileName);
  if (!result.ok) return result;
  invalidate(TAGS.activities, TAGS.drive);
  return { ok: true };
}

/** 인스타그램 게시물 사진을 모두 가져온다(사진 한도 안에서). 첫 장이 대표 사진. 실패하면 직접 올리도록 안내. */
export async function importInstagramPhotosAction(input: unknown): Promise<ActionResult<{ count: number; total: number }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = z.object({ id: z.string().regex(ACTIVITY_ID_RE) }).safeParse(input);
  if (!parsed.success) return validation(parsed.error);
  const activity = await getActivityForAdmin(parsed.data.id);
  if (!activity) return { ok: false, code: "NOT_FOUND", message: "활동을 찾을 수 없어요. 새로고침해 주세요." };
  if (!activity.instagramUrl) return { ok: false, code: "VALIDATION", message: "먼저 인스타그램 게시물 주소를 저장해 주세요." };
  // 예전에 가져온 인스타 사진은 스크립트가 지우고 다시 받으므로, 직접 올린 사진만 한도에서 뺀다.
  const own = (await listPhotosForAdmin(activity.folderId)).filter((p) => !isInstagramPhotoName(p.name)).length;
  const limit = MAX_PHOTOS - own;
  if (limit <= 0) return { ok: false, code: "CONFLICT", message: `사진이 이미 ${MAX_PHOTOS}장이에요. 직접 올린 사진을 지운 뒤 다시 가져와 주세요.` };
  const saved = await importInstagramPhotos(activity.folderId, activity.instagramUrl, limit);
  if (!saved.ok) return { ...saved, message: `${saved.message} 사진은 직접 올려 주세요.` };
  const cover = await setActivityCover(activity.id, saved.data.files[0]!.name);
  if (!cover.ok) return cover;
  invalidate(TAGS.activities, TAGS.drive);
  return { ok: true, data: { count: saved.data.files.length, total: saved.data.total } };
}

/** 사진 삭제(드라이브 휴지통 → 30일 안에 복구 가능). 대표 사진이면 대표 지정을 비운다. */
export async function trashActivityPhotoAction(input: unknown): Promise<ActionResult> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = ActivityPhotoRefSchema.safeParse(input);
  if (!parsed.success) return validation(parsed.error);
  const activity = await getActivityForAdmin(parsed.data.id);
  if (!activity) return { ok: false, code: "NOT_FOUND", message: "활동을 찾을 수 없어요. 새로고침해 주세요." };
  const photo = (await listPhotosForAdmin(activity.folderId)).find((p) => p.id === parsed.data.fileId);
  if (!photo) return { ok: false, code: "NOT_FOUND", message: "이미 지워진 사진이에요. 새로고침해 주세요." };
  const result = await trashActivityPhoto(activity.folderId, photo.id);
  if (!result.ok) return result;
  if (activity.coverFileName === photo.name) await setActivityCover(activity.id, "");
  invalidate(TAGS.activities, TAGS.drive);
  return { ok: true };
}
