// FN-P18 갤러리 카드 데이터: 서버(페이지)에서 만들어 클라이언트 조각에 props로 넘긴다. 훅 없음(서버 · 클라이언트 공용).
import { formatShortDate } from "@/lib/format";
import type { GalleryActivity } from "@/lib/schemas/activity";
import type { Dept } from "@/lib/schemas/common";

export type GalleryCardData = {
  id: string;
  title: string;
  dept: Dept;
  type: string;
  date: string;
  dateLabel: string;
  /** 카드(사진) 클릭 시 이동: 인스타그램 게시물, 없으면 활동 상세 */
  href: string;
  external: boolean;
  /** 활동 상세 주소 */
  detailHref: string;
  /** 대표 사진 먼저, 최대 4장. 0장이면 플레이스홀더 */
  photos: { id: string; alt: string }[];
};

export function toGalleryCardData(a: GalleryActivity): GalleryCardData {
  const detailHref = `/activities/${a.id}`;
  return {
    id: a.id,
    title: a.title,
    dept: a.dept,
    type: a.type,
    date: a.date,
    dateLabel: formatShortDate(a.date),
    href: a.instagramUrl ?? detailHref,
    external: Boolean(a.instagramUrl),
    detailHref,
    photos: a.photos.map((p, i) => ({ id: p.id, alt: `${a.title} 카드뉴스 ${i + 1}` })),
  };
}
