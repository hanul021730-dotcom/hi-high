import "server-only";
// 활동 사진 · 이미지 중계 허용 목록 (FN-P11, FN-P14)
import { cache } from "react";
import { cacheOptions, TAGS } from "@/lib/cache";
import { isSheetsConfigured } from "@/lib/env";
import { googleFetch } from "@/lib/google/auth";
import { listFolderImages, type DrivePhoto } from "@/lib/google/drive";
import { parseHero } from "@/lib/schemas/recruit-hero";
import { getPublishedFolderIds } from "./activities";
import { getSiteConfig } from "./config";
import { getStaff } from "./staff";

/** 활동 폴더의 사진(이름순, 전부). 시트 미연결이면 빈 배열. */
export const getActivityPhotos = cache(async (folderId: string): Promise<DrivePhoto[]> => {
  if (!isSheetsConfigured() || folderId.startsWith("seed-")) return [];
  try {
    return await listFolderImages(folderId);
  } catch (error) {
    console.warn("[repo:images] folder read failed", { folderId, error: error instanceof Error ? error.message : error });
    return [];
  }
});

/** 대표 사진: cover_file_name과 이름이 같은 파일, 없으면 이름순 첫 이미지. */
export async function getActivityCover(folderId: string, coverFileName?: string | null): Promise<DrivePhoto | null> {
  const photos = await getActivityPhotos(folderId);
  return photos.find((p) => coverFileName && p.name === coverFileName) ?? photos[0] ?? null;
}

/** 목록에 대표 사진 ID를 채운다(폴더별 1회 읽기, 병렬). */
export async function withCovers<T extends { folderId: string; coverFileName: string | null; coverFileId: string | null }>(items: T[]): Promise<T[]> {
  return Promise.all(items.map(async (a) => ({ ...a, coverFileId: a.coverFileId ?? (await getActivityCover(a.folderId, a.coverFileName))?.id ?? null })));
}

const FILE_ID_RE = /^[A-Za-z0-9_-]{20,80}$/;

/** 이 파일을 중계해도 되는가: 배너 · 모집 첫 화면 · 운영진 사진이거나, 공개 활동 폴더 안의 파일. */
export async function isAllowedImage(fileId: string): Promise<boolean> {
  if (!FILE_ID_RE.test(fileId) || !isSheetsConfigured()) return false;
  const [config, staff] = await Promise.all([getSiteConfig(), getStaff()]);
  if (config.banner_file_id === fileId) return true;
  if (parseHero(config.recruit_hero).some((p) => p.fileId === fileId)) return true;
  if ([...staff.current, ...Object.values(staff.past).flat()].some((s) => s.photoFileId === fileId)) return true;
  const parents = await getParents(fileId);
  if (!parents.length) return false;
  const allowed = await getPublishedFolderIds();
  return parents.some((p) => allowed.has(p));
}

export async function getParents(fileId: string): Promise<string[]> {
  try {
    const res = await googleFetch("drive", `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=parents,trashed&supportsAllDrives=true`, cacheOptions(TAGS.drive));
    const data = (await res.json()) as { parents?: string[]; trashed?: boolean };
    return data.trashed ? [] : (data.parents ?? []);
  } catch (error) {
    console.warn("[repo:images] parents lookup failed", { fileId, error: error instanceof Error ? error.message : error });
    return [];
  }
}
