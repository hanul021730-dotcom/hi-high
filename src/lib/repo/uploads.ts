import "server-only";
// 운영진 활동 작성: 드라이브 폴더 · 사진 쓰기 (FN-A12).
// 서비스 계정은 드라이브 뷰어라서 쓰기는 공용 계정 Apps Script 웹 앱(apps-script/SiteUpload.gs)에 맡긴다.
import { AppsScriptError, callAppsScript } from "@/lib/google/apps-script";
import { listFolderImages, type DrivePhoto } from "@/lib/google/drive";
import type { Dept } from "@/lib/schemas/common";
import { getAllActivityFolderIds } from "./activities";

export type UploadFail = { ok: false; code: "UPSTREAM"; message: string };
type Result<T> = { ok: true; data: T } | UploadFail;

async function run<T>(fn: () => Promise<T>, context: Record<string, unknown>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (error) {
    const message = error instanceof AppsScriptError ? error.message : "드라이브 저장 중 문제가 생겼어요. 잠시 후 다시 시도해 주세요.";
    console.warn("[repo:uploads] failed", { ...context, error: error instanceof Error ? error.message : error });
    return { ok: false, code: "UPSTREAM", message };
  }
}

/** 부서 폴더 아래 "YYYY-MM-DD 제목" 폴더(같은 이름이 있으면 재사용). */
export function createActivityFolder(dept: Dept, date: string, title: string): Promise<Result<{ folderId: string; folderUrl: string }>> {
  return run(() => callAppsScript<{ folderId: string; folderUrl: string }>("createFolder", { dept, date, title }), { action: "createFolder", dept, date });
}

/** 사진 한 장 저장. bytes는 브라우저에서 줄인 뒤 받은 것(서버 액션 1MB 한도). */
export function uploadActivityPhoto(folderId: string, file: { name: string; mimeType: string; bytes: ArrayBuffer }): Promise<Result<{ fileId: string; name: string }>> {
  return run(
    () =>
      callAppsScript<{ fileId: string; name: string }>("uploadPhoto", {
        folderId,
        name: file.name,
        mimeType: file.mimeType,
        data: Buffer.from(file.bytes).toString("base64"),
      }),
    { action: "uploadPhoto", folderId, name: file.name },
  );
}

export type ImportedPhoto = { fileId: string; name: string };

/** 한 번에 가져올 인스타 사진 수. 요청 하나가 시간 제한(60초) 안에 끝나도록 나눠서 부른다. */
export const INSTAGRAM_BATCH = 5;

/**
 * 인스타그램 게시물 사진을 offset부터 INSTAGRAM_BATCH장 저장("000_instagram.jpg", "001_…", 자르지 않은 원본).
 * offset 0이면 예전에 가져온 인스타 사진을 먼저 휴지통으로. total = 게시물 전체 장수.
 */
export async function importInstagramPhotos(folderId: string, instagramUrl: string, offset: number): Promise<Result<{ files: ImportedPhoto[]; total: number }>> {
  const result = await run(
    () => callAppsScript<{ fileId: string; name: string; files?: ImportedPhoto[]; total?: number }>("importInstagramCover", { folderId, instagramUrl, offset, limit: INSTAGRAM_BATCH }, 55_000),
    { action: "importInstagramCover", folderId, offset },
  );
  if (!result.ok) return result;
  // 예전 버전 스크립트는 첫 장만 돌려준다
  if (Array.isArray(result.data.files)) return { ok: true, data: { files: result.data.files, total: result.data.total ?? result.data.files.length } };
  return { ok: true, data: { files: [{ fileId: result.data.fileId, name: result.data.name }], total: 1 } };
}

export { isInstagramPhotoName } from "@/lib/activity-folder";
import type { ActivityFolderTarget } from "@/lib/activity-folder";

/** 사진을 드라이브 휴지통으로(30일 안에 복구 가능). */
export function trashActivityPhoto(folderId: string, fileId: string): Promise<Result<{ fileId: string }>> {
  return run(() => callAppsScript<{ fileId: string }>("trashPhoto", { folderId, fileId }), { action: "trashPhoto", folderId, fileId });
}

/** 부서를 바꾸면 폴더도 새 부서 폴더 아래로 옮긴다(정리용, 실패해도 사이트 표시는 그대로). */
export function moveActivityFolder(folderId: string, dept: ActivityFolderTarget): Promise<Result<{ folderId: string }>> {
  return run(() => callAppsScript<{ folderId: string }>("moveFolder", { folderId, dept }), { action: "moveFolder", folderId, dept });
}

/** 편집 화면용 사진 목록(캐시 없음). */
export async function listPhotosForAdmin(folderId: string): Promise<DrivePhoto[]> {
  if (folderId.startsWith("seed-")) return [];
  try {
    return await listFolderImages(folderId, { fresh: true });
  } catch (error) {
    console.warn("[repo:uploads] list failed", { folderId, error: error instanceof Error ? error.message : error });
    return [];
  }
}

/** 운영진 미리보기 허용: 어떤 활동 폴더(공개 여부 무관) 안의 파일인가. */
export async function isActivityFolderFile(parents: string[]): Promise<boolean> {
  if (!parents.length) return false;
  const all = await getAllActivityFolderIds();
  return parents.some((p) => all.has(p));
}
