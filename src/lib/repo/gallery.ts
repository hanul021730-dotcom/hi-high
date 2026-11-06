import "server-only";
// FN-P18 활동 갤러리 데이터: 최신 공개 활동 N건 + 활동마다 사진 ≤4장(대표 사진 먼저) + 인스타그램 링크.
import { cache } from "react";
import type { DrivePhoto } from "@/lib/google/drive";
import { getRecentPublishedActivities } from "./activities";
import { getActivityPhotos } from "./images";
import type { ActivitySummary, GalleryActivity } from "@/lib/schemas/activity";

export const GALLERY_LIMIT = 12;
export const GALLERY_PHOTOS_PER_ACTIVITY = 4;

/** 대표 사진을 맨 앞으로, 나머지는 이름순. */
export function pickGalleryPhotos(photos: DrivePhoto[], coverFileName: string | null, max = GALLERY_PHOTOS_PER_ACTIVITY): { id: string; name: string }[] {
  const cover = photos.find((p) => coverFileName && p.name === coverFileName);
  const ordered = cover ? [cover, ...photos.filter((p) => p.id !== cover.id)] : photos;
  return ordered.slice(0, max).map((p) => ({ id: p.id, name: p.name }));
}

/** 활동 목록에 갤러리용 사진(≤4, 대표 먼저)을 붙인다. 사진 0장도 남긴다(아카이브는 플레이스홀더로 표시). */
export async function attachGalleryPhotos<T extends ActivitySummary>(items: T[]): Promise<(T & { photos: { id: string; name: string }[] })[]> {
  return Promise.all(
    items.map(async (a) => {
      const photos = pickGalleryPhotos(await getActivityPhotos(a.folderId), a.coverFileName);
      return { ...a, coverFileId: photos[0]?.id ?? a.coverFileId, photos };
    }),
  );
}

/** 갤러리용 활동(사진 0장은 제외). 시트 · 드라이브 미연결이면 빈 배열 → 섹션 숨김. */
export const getGalleryActivities = cache(async (limit = GALLERY_LIMIT): Promise<GalleryActivity[]> => {
  const withPhotos = await attachGalleryPhotos(await getRecentPublishedActivities(limit));
  return withPhotos.filter((a) => a.photos.length > 0);
});
