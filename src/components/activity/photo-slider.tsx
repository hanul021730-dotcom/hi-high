"use client";
// SCR-P04 ① 사진 슬라이드 (FN-P10): 스와이프(스크롤 스냅) · 화살표 · 점. 상태는 현재 번호뿐.
import { useEffect, useRef, useState } from "react";

type Photo = { id: string; alt: string };

export function PhotoSlider({ photos }: { photos: Photo[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  // 스크롤 위치 → 현재 번호 (스와이프 · 화살표 모두 여기서 반영)
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setIndex(Math.round(track.scrollLeft / Math.max(1, track.clientWidth))));
    };
    track.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      track.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  const go = (next: number) => {
    const track = trackRef.current;
    if (!track) return;
    const clamped = Math.max(0, Math.min(photos.length - 1, next));
    track.scrollTo({ left: clamped * track.clientWidth, behavior: "smooth" });
  };

  if (photos.length === 0) return null;
  const many = photos.length > 1;

  return (
    <div className="slider" aria-roledescription="carousel" aria-label="활동 사진">
      <div
        className="slider-track"
        ref={trackRef}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(index + 1);
          if (e.key === "ArrowLeft") go(index - 1);
        }}
      >
        {photos.map((p, i) => (
          <figure key={p.id} className="slider-item" aria-hidden={i !== index} aria-label={`${i + 1} / ${photos.length}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- 드라이브 중계 경로라 next/image 최적화 대상이 아님 */}
            <img src={`/api/img/${p.id}?w=1200`} alt={p.alt} loading={i === 0 ? "eager" : "lazy"} draggable={false} />
          </figure>
        ))}
      </div>
      {many && (
        <>
          <button type="button" className="slider-arrow prev" onClick={() => go(index - 1)} disabled={index === 0} aria-label="이전 사진">
            이전
          </button>
          <button type="button" className="slider-arrow next" onClick={() => go(index + 1)} disabled={index === photos.length - 1} aria-label="다음 사진">
            다음
          </button>
          <div className="slider-dots" role="tablist" aria-label="사진 선택">
            {photos.map((p, i) => (
              <button key={p.id} type="button" role="tab" aria-selected={i === index} aria-label={`${i + 1}번째 사진`} className={i === index ? "active" : ""} onClick={() => go(i)} />
            ))}
          </div>
          <span className="slider-count" aria-live="polite">
            {index + 1} / {photos.length}
          </span>
        </>
      )}
    </div>
  );
}
