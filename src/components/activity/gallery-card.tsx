"use client";
// FN-P18 갤러리 카드 1장: 대표 사진 + 뒤에 겹친 사진(호버 · 포커스 · 탭에 부채꼴로 펼침) + 안내 알약 + 설명.
// track(홈 가로 트랙): 카드 전체가 링크. grid(활동 아카이브): 사진은 인스타/상세 링크, 제목은 항상 보이고 상세로.
import Link from "next/link";
import type { CSSProperties, MouseEvent } from "react";
import { DeptBadge } from "@/components/common";
import type { GalleryCardData } from "./gallery-data";

type Props = {
  item: GalleryCardData;
  variant: "track" | "grid";
  open: boolean;
  priority?: boolean;
  onActivate: (e: MouseEvent<HTMLAnchorElement>, id: string) => void;
};

export function GalleryCard({ item, variant, open, priority = false, onActivate }: Props) {
  const [cover, ...rest] = item.photos;
  const linkProps = item.external ? { target: "_blank", rel: "noopener noreferrer" } : {};
  const pill = item.external ? "인스타그램에서 더 보기 ↗" : "자세히 보기 →";

  const stack = (
    <span className="gallery-stack">
      {rest.map((p, n) => (
        // eslint-disable-next-line @next/next/no-img-element -- 드라이브 중계 경로라 next/image 최적화 대상이 아님
        <img key={p.id} className="gallery-trail" style={{ "--n": n + 1 } as CSSProperties} src={`/api/img/${p.id}?w=480`} alt={p.alt} loading="lazy" draggable={false} />
      ))}
      {cover ? (
        // eslint-disable-next-line @next/next/no-img-element -- 드라이브 중계 경로
        <img className="gallery-cover" src={`/api/img/${cover.id}?w=480`} alt={cover.alt} loading={priority ? "eager" : "lazy"} draggable={false} />
      ) : (
        <span className="gallery-cover gallery-cover-empty" aria-hidden>
          ✳
        </span>
      )}
      <span className="gallery-pill">{pill}</span>
    </span>
  );
  const meta = (
    <span className="gallery-meta">
      <time dateTime={item.date}>{item.dateLabel}</time>
      <DeptBadge dept={item.dept} />
      <span className="tag tag-gray">{item.type}</span>
    </span>
  );
  const className = `gallery-card gallery-card--${variant}${open ? " is-open" : ""}`;

  if (variant === "track") {
    const body = (
      <>
        {stack}
        <span className="gallery-caption">
          {meta}
          <strong>{item.title}</strong>
        </span>
      </>
    );
    return item.external ? (
      <a className={className} href={item.href} {...linkProps} onClick={(e) => onActivate(e, item.id)} draggable={false}>
        {body}
      </a>
    ) : (
      <Link className={className} href={item.href} onClick={(e) => onActivate(e, item.id)} draggable={false}>
        {body}
      </Link>
    );
  }

  return (
    <article className={className}>
      {item.external ? (
        <a className="gallery-stack-link" href={item.href} {...linkProps} onClick={(e) => onActivate(e, item.id)} aria-label={`${item.title} — 인스타그램에서 더 보기`} draggable={false}>
          {stack}
        </a>
      ) : (
        <Link className="gallery-stack-link" href={item.href} onClick={(e) => onActivate(e, item.id)} aria-label={`${item.title} — 자세히 보기`} draggable={false}>
          {stack}
        </Link>
      )}
      <div className="gallery-caption">
        {meta}
        <Link href={item.detailHref} className="gallery-title">
          {item.title}
        </Link>
      </div>
    </article>
  );
}
