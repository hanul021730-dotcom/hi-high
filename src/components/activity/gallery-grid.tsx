"use client";
// SCR-P03 활동 아카이브 카드 격자 (FN-P09 + FN-P18 펼침): 호버 · 포커스는 CSS, 모바일 첫 탭 펼침 · 둘째 탭 이동만 상태로.
import { useRef, useState, type MouseEvent } from "react";
import { GalleryCard } from "./gallery-card";
import type { GalleryCardData } from "./gallery-data";

export function GalleryGrid({ items }: { items: GalleryCardData[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const touch = useRef(false);

  const onActivate = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (touch.current && openId !== id) {
      e.preventDefault(); // 모바일 첫 탭: 펼치기만
      setOpenId(id);
    }
  };

  return (
    <div className="gallery-grid" onPointerDown={(e) => (touch.current = e.pointerType === "touch")}>
      {items.map((item, i) => (
        <GalleryCard key={item.id} item={item} variant="grid" open={openId === item.id} priority={i < 2} onActivate={onActivate} />
      ))}
    </div>
  );
}
