"use client";
// SCR-P03a 활동 갤러리 (FN-P18): 드래그로 넘기는 가로 트랙. 카드는 gallery-card.tsx(track 변형).
// 상태는 "열린 카드 id" · "드래그 중"뿐. 데이터는 서버(홈 페이지)가 props로 준다 — 홈은 정적 유지 (ADR-16).
import { useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { GalleryCard } from "./gallery-card";
import type { GalleryCardData } from "./gallery-data";

export type { GalleryCardData } from "./gallery-data";

const DRAG_THRESHOLD = 8;

export function ActivityGallery({ items }: { items: GalleryCardData[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const lastPointerType = useRef("mouse");

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    if (!track) return;
    lastPointerType.current = e.pointerType;
    if (e.pointerType !== "mouse" || e.button !== 0) return; // 터치 · 펜은 브라우저 스크롤이 더 자연스럽다
    drag.current = { x: e.clientX, left: track.scrollLeft, moved: false };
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

  const onActivate = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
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
      {items.map((item, i) => (
        <GalleryCard key={item.id} item={item} variant="track" open={openId === item.id} priority={i < 2} onActivate={onActivate} />
      ))}
    </div>
  );
}
