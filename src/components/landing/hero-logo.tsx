"use client";
// SCR-P01 첫 화면 로고 (FN-C01). 레퍼런스: mandl.design 첫 화면.
// ① 처음: 손 아이콘 + HI-HIGH가 살짝 떠오르고 글자가 커서와 함께 한 글자씩 타이핑된다(CSS).
// ② 스크롤: 로고는 위로 올라가다 화면 위쪽에 붙는다(sticky).
// ③ 붙는 순간: 스크롤 양과 상관없이 0.6초 전환으로 로고 전체가 왼쪽 위 메뉴 로고 자리까지 쏙 작아지고(:root[data-logomark="corner"]),
//    다 작아지면 메뉴 로고와 메뉴가 나타난다. 위로 올리면 반대로 다시 커진다.
// 모션 줄이기 · 스크립트 실패 시에는 아무것도 바꾸지 않는다(메뉴는 처음부터 보임).
import { useEffect } from "react";

export function HeroLogo() {
  useEffect(() => {
    const root = document.documentElement;
    const bar = document.querySelector<HTMLElement>(".gnav");
    const logo = document.querySelector<HTMLElement>("[data-hero-logo]");
    const hand = logo?.querySelector<HTMLElement>("[data-hero-mark]");
    const shell = bar?.querySelector<HTMLElement>(".gnav-shell");
    // 지금 보이는 메뉴 로고(데스크톱은 전체 바, 모바일은 캡슐)
    const pickBox = () =>
      Array.from(bar?.querySelectorAll<HTMLElement>(".gnav-logo") ?? []).find((el) => el.getClientRects().length > 0) ??
      bar?.querySelector<HTMLElement>(".gnav-logo") ??
      null;
    if (!bar || !logo || !hand || !shell || !pickBox() || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let threshold = 0;
    let frame = 0;
    const layout = () => {
      const corner = root.dataset.logomark === "corner";
      if (corner) delete root.dataset.logomark;
      logo.style.transition = "none";
      // 메뉴 로고 이미지 자리(숨김 상태의 translateY를 빼고 잰다)
      const box = pickBox()!;
      const b = box.getBoundingClientRect();
      // 숨김 상태의 메뉴는 translate로 10px 올라가 있다
      const shift = Number.parseFloat(getComputedStyle(shell).translate.split(" ")[1] ?? "0") || 0;
      const cs = getComputedStyle(box);
      const inset = (Number.parseFloat(cs.paddingLeft) || 0) + (Number.parseFloat(cs.borderLeftWidth) || 0);
      const target = { left: b.left + inset, top: b.top - shift + inset, size: b.width - 2 * inset };
      const gutter = Math.max(8, target.top);
      logo.style.setProperty("--stick", `${gutter}px`);
      const l = logo.getBoundingClientRect();
      const h = hand.getBoundingClientRect();
      // 붙은 자리(top = gutter)에서 손 아이콘이 메뉴 로고와 겹치도록: translate(tx, ty) scale(s), 기준점은 로고 왼쪽 위
      const s = target.size / h.width;
      const hx = h.left - l.left;
      const hy = h.top - l.top;
      const tx = target.left - l.left - s * hx;
      const ty = target.top - gutter - s * hy;
      logo.style.setProperty("--corner", `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) scale(${s.toFixed(5)})`);
      // 지금 스크롤 위치와 상관없이 원래 문서 위치 기준으로 붙는 지점을 잰다
      const stuck = l.top <= gutter + 0.5 && window.scrollY > 0;
      threshold = stuck ? Number(logo.dataset.threshold ?? 0) : l.top + window.scrollY - gutter;
      logo.dataset.threshold = String(threshold);
      void logo.offsetWidth;
      logo.style.transition = "";
      if (corner) root.dataset.logomark = "corner";
    };
    const update = () => {
      frame = 0;
      const corner = window.scrollY >= threshold - 0.5;
      if ((root.dataset.logomark === "corner") !== corner) {
        if (corner) root.dataset.logomark = "corner";
        else delete root.dataset.logomark;
        bar.toggleAttribute("data-docked", corner); // class가 아닌 속성: 상단 메뉴가 다시 그려져도(className) 지워지지 않게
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
      bar.removeAttribute("data-docked");
    };
  }, []);
  return null;
}
