"use client";
// SCR-P01 홈 쇼케이스 움직임 (레퍼런스: Apple 제품 페이지의 스크롤 방식).
// 1) [data-scrub]: 화면 가운데에 붙은 문단의 단어가 스크롤에 맞춰 회색에서 진하게 채워진다(--p 0~1, 위로 올리면 되돌아감).
// 2) [data-up]: 화면에 들어오면 아래에서 위로 한 번 페이드업. 이미 지나친 것은 바로 보인다.
// 3) [data-tone]: 화면 가운데에 있는 구간의 색 이름을 바깥 구역(.landing-showcase)에 붙여 배경색이 부드럽게 바뀐다(레퍼런스 mandl.design).
// 스크롤을 가로채지 않는다. 모바일 · 모션 줄이기 · 스크립트 실패 시에도 최종 상태가 보인다(숨김은 [data-ready]일 때만).
import { useEffect, useRef } from "react";
import styles from "./showcase.module.css";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function ShowcaseMotion({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrap = root.current;
    if (!wrap || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const scrubs = Array.from(wrap.querySelectorAll<HTMLElement>("[data-scrub]"));
    const ups = Array.from(wrap.querySelectorAll<HTMLElement>("[data-up]"));
    const toned = Array.from(wrap.querySelectorAll<HTMLElement>("[data-tone]"));
    const host = wrap.closest<HTMLElement>(".landing-showcase");
    let frame = 0;

    const update = () => {
      frame = 0;
      const vh = window.innerHeight;
      for (const el of scrubs) {
        const r = el.getBoundingClientRect();
        const run = Math.max(1, el.offsetHeight - vh);
        const p = r.bottom < 0 ? 1 : clamp01((-r.top + vh * 0.15) / (run * 0.8));
        el.style.setProperty("--p", p.toFixed(4));
      }
      if (host) {
        const mid = vh * 0.5;
        const active = toned.find((el) => {
          const r = el.getBoundingClientRect();
          return r.top <= mid && r.bottom > mid;
        });
        const tone = active?.dataset.tone ?? "paper";
        if (host.dataset.tone !== tone) host.dataset.tone = tone;
      }
      for (const el of ups) {
        if (el.hasAttribute("data-in")) continue;
        const r = el.getBoundingClientRect();
        if (r.top < vh * 0.88) {
          if (r.bottom < 0) el.setAttribute("data-instant", "");
          el.setAttribute("data-in", "");
        }
      }
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    try {
      update();
      for (const el of ups) if (el.hasAttribute("data-in")) el.setAttribute("data-instant", "");
      wrap.setAttribute("data-ready", "");
    } catch (error) {
      console.warn("showcase motion init failed", error);
      return;
    }
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
    };
  }, []);

  return (
    <div ref={root} className={styles.showcase}>
      {children}
    </div>
  );
}
