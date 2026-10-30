"use client";

import { useState } from "react";

export function PhotoGallery({ images, title }: { images: string[]; title: string }) {
  const [index, setIndex] = useState(0);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  if (!images.length) return <div className="activity-gallery activity-gallery-empty"><span>HI-HIGH<br/><small>함께한 순간</small></span></div>;
  const move = (offset: number) => setIndex((current) => (current + offset + images.length) % images.length);
  return <div className="activity-gallery" onTouchStart={(event) => setTouchStart(event.touches[0]?.clientX ?? null)} onTouchEnd={(event) => { if (touchStart === null) return; const delta = event.changedTouches[0]?.clientX - touchStart; if (Math.abs(delta) > 45) move(delta > 0 ? -1 : 1); setTouchStart(null); }}><img src={images[index]} alt={`${title} 사진 ${index + 1}`} /><div className="gallery-controls"><span>{index + 1} / {images.length}</span>{images.length > 1 && <div><button type="button" aria-label="이전 사진" onClick={() => move(-1)}>←</button><button type="button" aria-label="다음 사진" onClick={() => move(1)}>→</button></div>}</div>{images.length > 1 && <div className="gallery-dots" aria-label="사진 선택">{images.map((_, dot) => <button type="button" key={dot} aria-label={`${dot + 1}번 사진`} aria-current={index === dot ? "true" : undefined} onClick={() => setIndex(dot)}/>)}</div>}</div>;
}
