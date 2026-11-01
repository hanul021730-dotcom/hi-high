"use client";
// SCR-P03a 활동 갤러리 (FN-P18): 드래그로 넘기는 가로 트랙 + 호버(데스크톱) · 첫 탭(모바일)에 뒤 사진이 펼쳐지는 카드.
// 상태는 "열린 카드 id" · "드래그 중"뿐. 데이터는 서버(홈 페이지)가 props로 준다 — 홈은 정적 유지 (ADR-16).
import Link from "next/link";
import { useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { DeptBadge } from "@/components/common";
import type { Dept } from "@/lib/schemas/common";

export type GalleryCardData = {
  id: string;
  title: string;
  dept: Dept;
  type: string;
  date: string;
  dateLabel: string;
  href: string;
  external: boolean;
  photos: { id: string; alt: string }[];
};

const DRAG_THRESHOLD = 8;

export function ActivityGallery({ items }: { items: GalleryCardData[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean; pointerType: string } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const lastPointerType = useRef("mouse");

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    if (!track) return;
    lastPointerType.current = e.pointerType;
    if (e.pointerType !== "mouse" || e.button !== 0) return; // 터치 · 펜은 브라우저 스크롤이 더 자연스럽다
    drag.current = { x: e.clientX, left: track.scrollLeft, moved: false, pointerType: e.pointerType };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const track = trackRef.current;
    if (!d || !track) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) < DRAG_THRESHOLD) return;
    if (!d.moved) {
      d.moved = true;
      setDragging(true);
      track.setPointerCapture(e.pointerId);
    }
    track.scrollLeft = d.left - dx;
  };
  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    if (d.moved && trackRef.current?.hasPointerCapture(e.pointerId)) trackRef.current.releasePointerCapture(e.pointerId);
    // 드래그 직후 click은 무시해야 하므로 moved 표시를 한 틱 더 둔다
    setTimeout(() => {
      drag.current = null;
      setDragging(false);
    }, 0);
  };

  const onCardClick = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (drag.current?.moved) {
      e.preventDefault(); // 드래그로 넘긴 뒤 손을 뗀 것 — 이동하지 않는다
      return;
    }
    if (lastPointerType.current === "touch" && openId !== id) {
      e.preventDefault(); // 모바일 첫 탭: 펼치기만
      setOpenId(id);
    }
  };

  return (
    <div className={`gallery-track${dragging ? " is-dragging" : ""}`} ref={trackRef} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag} onPointerLeave={endDrag}>
      {items.map((item, i) => {
        const open = openId === item.id;
        const [cover, ...rest] = item.photos;
        if (!cover) return null; // repo가 사진 0장은 거르지만 타입상 방어
        const linkProps = item.external ? { target: "_blank", rel: "noopener noreferrer" } : {};
        const card = (
          <>
            <span className="gallery-stack" aria-hidden={rest.length === 0 ? undefined : false}>
              {rest.map((p, n) => (
                // eslint-disable-next-line @next/next/no-img-element -- 드라이브 중계 경로라 next/image 최적화 대상이 아님
                <img key={p.id} className="gallery-trail" style={{ "--n": n + 1 } as React.CSSProperties} src={`/api/img/${p.id}?w=480`} alt={p.alt} loading="lazy" draggable={false} />
              ))}
              {/* eslint-disable-next-line @next/next/no-img-element -- 드라이브 중계 경로 */}
              <img className="gallery-cover" src={`/api/img/${cover.id}?w=480`} alt={cover.alt} loading={i < 2 ? "eager" : "lazy"} draggable={false} />
              <span className="gallery-pill">{item.external ? "인스타그램에서 더 보기 ↗" : "자세히 보기 →"}</span>
            </span>
            <span className="gallery-caption">
              <span className="gallery-meta">
                <time dateTime={item.date}>{item.dateLabel}</time>
                <DeptBadge dept={item.dept} />
                <span className="tag tag-gray">{item.type}</span>
              </span>
              <strong>{item.title}</strong>
            </span>
          </>
        );
        const className = `gallery-card${open ? " is-open" : ""}`;
        return item.external ? (
          <a key={item.id} className={className} data-open={open || undefined} href={item.href} {...linkProps} onClick={(e) => onCardClick(e, item.id)} draggable={false}>
            {card}
          </a>
        ) : (
          <Link key={item.id} className={className} data-open={open || undefined} href={item.href} onClick={(e) => onCardClick(e, item.id)} draggable={false}>
            {card}
          </Link>
        );
      })}
    </div>
  );
}
