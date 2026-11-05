"use client";
// SCR-P01 첫 화면 로고 (FN-C01). 레퍼런스: mandl.design 첫 화면을 그대로 따른다.
// ① 처음: 큰 로고(손 아이콘 + HI-HIGH)가 살짝 떠오르고 글자가 커서와 함께 한 글자씩 타이핑된다(CSS).
// ② 스크롤: 큰 로고는 그대로 위로 올라가고, 손 아이콘만 sticky라서 상단 메뉴 로고 높이에서 붙는다.
// ③ 붙는 순간: 스크롤 양과 상관없이 0.5초 전환으로 메뉴 로고 자리까지 작아지고(:root[data-logomark="corner"]),
//    큰 글자는 사라지며 메뉴가 나타난다. 위로 올리면 반대로. 모션 줄이기 · 스크립트 실패 시에는 아무것도 바꾸지 않는다.
import Image from "next/image";
import { useEffect, useRef } from "react";

export function HeroLogo() {
  const track = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const bar = document.querySelector<HTMLElement>(".topbar");
    const place = document.querySelector<HTMLElement>("[data-hero-mark]");
    const box = bar?.querySelector<HTMLElement>(".topbar-logo");
    const brand = bar?.querySelector<HTMLElement>(".topbar-brand");
    const tr = track.current;
    const mk = mark.current;
    if (!bar || !place || !box || !brand || !tr || !mk || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const host = tr.offsetParent as HTMLElement | null;
    if (!host) return;

    let threshold = 0;
    let frame = 0;
    const layout = () => {
      const p = place.getBoundingClientRect();
      const h = host.getBoundingClientRect();
      // 메뉴 로고 이미지 자리(숨김 상태의 translateY를 빼고 잰다)
      const b = box.getBoundingClientRect();
      const shift = new DOMMatrixReadOnly(getComputedStyle(brand).transform).m42;
      const pad = Number.parseFloat(getComputedStyle(box).paddingLeft) || 0;
      const border = Number.parseFloat(getComputedStyle(box).borderLeftWidth) || 0;
      const target = { left: b.left + pad + border, top: b.top - shift + pad + border, size: b.width - 2 * (pad + border) };
      tr.style.top = `${p.top - h.top}px`;
      tr.style.left = `${p.left - h.left}px`;
      tr.style.width = `${p.width}px`;
      tr.style.setProperty("--mark-top", `${target.top}px`);
      mk.style.setProperty("--corner", `translateX(${(target.left - p.left).toFixed(2)}px) scale(${(target.size / p.width).toFixed(5)})`);
      threshold = p.top + window.scrollY - target.top;
    };
    const update = () => {
      frame = 0;
      const corner = window.scrollY >= threshold - 0.5;
      if ((root.dataset.logomark === "corner") !== corner) {
        if (corner) root.dataset.logomark = "corner";
        else delete root.dataset.logomark;
        bar.classList.toggle("is-docked", corner);
      }
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const relayout = () => {
      layout();
      update();
    };
    try {
      layout();
      root.setAttribute("data-logomark-ready", "");
      bar.setAttribute("data-morph", "");
      update();
    } catch (error) {
      console.warn("hero logo init failed", error);
      return;
    }
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", relayout);
    document.fonts?.ready.then(relayout).catch(() => {});
    const settle = window.setTimeout(relayout, 1800); // 타이핑이 끝난 뒤 한 번 더
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", relayout);
      root.removeAttribute("data-logomark-ready");
      delete root.dataset.logomark;
      bar.removeAttribute("data-morph");
      bar.classList.remove("is-docked");
    };
  }, []);

  return (
    <div ref={track} className="hero-mark-track" aria-hidden>
      <span ref={mark} className="hero-mark-sticky">
        <Image src="/images/hihigh-original-hand.png" alt="" width={400} height={376} priority />
      </span>
    </div>
  );
}
