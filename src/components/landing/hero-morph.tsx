"use client";
// SCR-P01 첫 화면 → 상단 메뉴 (FN-C01). 레퍼런스: mandl.design.
// 처음에는 큰 HI-HIGH만 보이고 상단 메뉴는 숨어 있다. 스크롤하면 큰 HI-HIGH가 왼쪽 위 로고 자리로 쓱 작아지며 들어가고,
// 다 들어가면 손 로고와 메뉴가 차례로 나타난다(.topbar.is-docked). 스크롤에 맞춰 움직이고 위로 올리면 되돌아간다.
// 모션 줄이기 · 스크립트 실패 시에는 아무것도 숨기지 않는다(숨김은 .topbar[data-morph]일 때만).
import { useEffect } from "react";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function HeroMorph() {
  useEffect(() => {
    const bar = document.querySelector<HTMLElement>(".topbar");
    const wrap = document.querySelector<HTMLElement>(".landing-title-wrap");
    const word = wrap?.querySelector<SVGGraphicsElement>("[data-hero-word] text");
    const brand = bar?.querySelector<HTMLElement>(".topbar-brand");
    if (!bar || !wrap || !word || !brand || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let start = { left: 0, top: 0, h: 1, ox: 0, oy: 0 };
    let frame = 0;
    const measure = () => {
      wrap.style.transform = "";
      const w = word.getBoundingClientRect();
      const r = wrap.getBoundingClientRect();
      start = { left: w.left, top: w.top + window.scrollY, h: w.height || 1, ox: w.left - r.left, oy: w.top - r.top };
      wrap.style.transformOrigin = `${start.ox}px ${start.oy}px`;
    };
    const update = () => {
      frame = 0;
      const s = window.scrollY;
      const dist = Math.min(440, window.innerHeight * 0.55);
      const t = clamp01(s / dist);
      const e = ease(t);
      const target = brand.getBoundingClientRect();
      const scale = 1 + (target.height / start.h - 1) * e;
      const left = start.left + (target.left - start.left) * e;
      const top = start.top + (target.top - start.top) * e; // 처음 화면 위치에서 로고 위치로(스크롤과 함께 따라 붙음)
      const x = left - start.left;
      const y = top - (start.top - s);
      wrap.style.transform = t > 0 ? `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scale.toFixed(4)})` : "";
      wrap.style.opacity = String(t < 0.82 ? 1 : clamp01(1 - (t - 0.82) / 0.16));
      wrap.style.visibility = t >= 0.99 ? "hidden" : "";
      bar.classList.toggle("is-docked", t >= 0.9);
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const remeasure = () => {
      measure();
      request();
    };
    try {
      measure();
      bar.setAttribute("data-morph", "");
      update();
    } catch (error) {
      bar.removeAttribute("data-morph");
      console.warn("hero morph init failed", error);
      return;
    }
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", remeasure);
    document.fonts?.ready.then(remeasure).catch(() => {});
    // 글자 그리기(약 3초)가 끝난 뒤 위치를 다시 잰다
    const settle = window.setTimeout(remeasure, 3000);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", remeasure);
      bar.removeAttribute("data-morph");
      bar.classList.remove("is-docked");
      wrap.style.transform = "";
      wrap.style.opacity = "";
      wrap.style.visibility = "";
    };
  }, []);
  return null;
}
