// SCR-P03 활동 시네마 (FN-P09 · P10): 공개 활동 전체를 검은 극장의 휘어진 스크린으로. 부서 · 연도 · 페이지 구분 없이 최신순 한 줄.
// 화면을 누르면 같은 자리에서 제목 · 글 · 사진이 열린다. 글 하나만의 주소는 /activities/[id] 그대로.
import type { Metadata } from "next";
import { ActivityCinema, type CinemaItem } from "@/components/activity/activity-cinema";
import { activityPreview } from "@/lib/activity-preview";
import { isSheetsConfigured } from "@/lib/env";
import { getAllPublishedActivities, getPublishedActivity } from "@/lib/repo/activities";
import { getActivityPhotos } from "@/lib/repo/images";

export const metadata: Metadata = { title: "활동", description: "하이하이가 해 온 봉사와 버킷 활동을 사진으로 둘러봐요." };

export default async function Activities() {
  const preview = !isSheetsConfigured();
  const items: CinemaItem[] = preview
    ? activityPreview.map((a) => ({ ...a, poster: a.photos[0]?.src ?? null }))
    : await Promise.all(
        (await getAllPublishedActivities()).map(async (a) => {
          const [detail, photos] = await Promise.all([getPublishedActivity(a.id), getActivityPhotos(a.folderId)]);
          const cover = photos.find((p) => p.name === a.coverFileName) ?? (a.coverFileId ? photos.find((p) => p.id === a.coverFileId) : undefined);
          const ordered = cover ? [cover, ...photos.filter((p) => p.id !== cover.id)] : photos;
          return {
            id: a.id,
            title: a.title,
            dept: a.dept,
            type: a.type,
            date: a.date,
            author: a.author,
            instagramUrl: a.instagramUrl,
            participants: detail?.participants ?? null,
            body: detail?.body ?? "",
            poster: ordered[0] ? `/api/img/${ordered[0].id}?w=900` : null,
            photos: ordered.map((p, i) => ({ src: `/api/img/${p.id}?w=1600`, alt: `${a.title} 사진 ${i + 1}` })),
          };
        }),
      );

  return (
    <main aria-label="하이하이 활동" data-cinema-page>
      {/* 상영관은 그림 위주라 화면 낭독기용 제목을 둔다 */}
      <h1 className="sr-only">하이하이 활동</h1>
      <ActivityCinema items={items} preview={preview} />
    </main>
  );
}
