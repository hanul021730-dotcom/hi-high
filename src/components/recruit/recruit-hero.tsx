"use client";
// SCR-P07 ① 모집 첫 화면 배경 (FN-P15, FN-A17): 사진 여러 장이면 약 6초마다 1초에 걸쳐 겹쳐 바뀐다. 제목 · 버튼은 그대로.
// 한 장이면 정지, 없으면 아무것도 그리지 않는다(바깥의 초록 그라데이션이 보인다). 모션 줄이기 설정이면 첫 사진에서 멈춘다.
// JumpLink: 같은 페이지 안 이동. 고정 상단바 아래로 맞추고(scroll-margin-top), 모션 줄이기면 즉시 이동, 도착한 제목으로 초점을 옮긴다.
import { useEffect, useState, type ReactNode } from "react";

export type HeroSlide = { src: string; srcSet: string; x: number; y: number };

const INTERVAL_MS = 6000;

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function HeroSlides({ slides, className, imageClassName }: { slides: HeroSlide[]; className?: string; imageClassName?: string }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (slides.length < 2 || prefersReducedMotion()) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setIndex((i) => (i + 1) % slides.length);
    }, INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  if (slides.length === 0) return null;
  return (
    <div className={className} aria-hidden>
      {slides.map((s, i) => (
        // eslint-disable-next-line @next/next/no-img-element -- /api/img 중계 사진(srcset) 여러 장을 겹쳐 크로스페이드한다
        <img
          key={s.src}
          className={imageClassName}
          src={s.src}
          srcSet={s.srcSet || undefined}
          sizes="100vw"
          alt=""
          data-active={i === index || undefined}
          loading={i === 0 ? "eager" : "lazy"}
          fetchPriority={i === 0 ? "high" : "low"}
          decoding="async"
          style={{ objectPosition: `${s.x}% ${s.y}%` }}
        />
      ))}
    </div>
  );
}

export function JumpLink({ target, className, children, ariaLabel }: { target: string; className?: string; children: ReactNode; ariaLabel?: string }) {
  return (
    <a
      href={`#${target}`}
      className={className}
      aria-label={ariaLabel}
      onClick={(event) => {
        const el = document.getElementById(target);
        if (!el) return;
        event.preventDefault();
        el.scrollIntoView({ behavior: prefersReducedMotion() ? "instant" : "smooth", block: "start" });
        el.focus({ preventScroll: true });
        history.replaceState(null, "", `#${target}`);
      }}
    >
      {children}
    </a>
  );
}
