"use client";
// 공개 페이지 마우스 휠 부드럽게(FN-C01 보조). 일반 마우스 휠은 한 칸에 100px씩 뚝뚝 끊겨 움직이므로,
// 휠 한 칸의 이동량을 목표로 쌓아 두고 매 프레임 조금씩 따라가 미끄러지듯 스크롤한다.
// 터치패드 · 터치 · 키보드 · 스크롤바 끌기는 원래대로 두고(이미 부드러움), 운영진 화면 · 모션 줄이기 · Ctrl 확대 · 안쪽 스크롤 영역은 건드리지 않는다.
import { useEffect } from "react";

const FOLLOW = 9; // 따라가는 빠르기(클수록 빨리 멈춤)

/** 이 요소 안에서 같은 방향으로 더 스크롤할 수 있는 영역이 있으면 그쪽에 맡긴다. */
function innerScroller(target: EventTarget | null, dy: number) {
  let el = target instanceof Element ? target : null;
  while (el && el !== document.body && el !== document.documentElement) {
    const style = getComputedStyle(el);
    if (/(auto|scroll)/.test(style.overflowY) && el.scrollHeight > el.clientHeight + 1) {
      if (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
    }
    if (el instanceof HTMLDialogElement || el.tagName === "TEXTAREA" || el.tagName === "SELECT") return true;
    el = el.parentElement;
  }
  return false;
}

export function SmoothWheel() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let target = window.scrollY;
    let current = window.scrollY;
    let frame = 0;
    let last = 0;

    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const step = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      current += (target - current) * (1 - Math.exp(-FOLLOW * dt));
      if (Math.abs(target - current) < 0.5) current = target;
      window.scrollTo({ top: current, behavior: "instant" });
      frame = current === target ? 0 : requestAnimationFrame(step);
    };
    const onWheel = (event: WheelEvent) => {
      if (event.defaultPrevented || event.ctrlKey || location.pathname.startsWith("/admin")) return;
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      // 터치패드(작은 소수 단위로 연속 입력)는 이미 부드러우므로 그대로 둔다
      const pixel = event.deltaMode === 0;
      if (pixel && (Math.abs(event.deltaY) < 40 || !Number.isInteger(event.deltaY))) return;
      if (innerScroller(event.target, event.deltaY)) return;
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? window.innerHeight : 1;
      if (!frame) target = current = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      target = Math.min(max, Math.max(0, target + event.deltaY * unit));
      if (!frame) {
        last = 0;
        frame = requestAnimationFrame(step);
      }
    };
    // 휠 말고 다른 방법(스크롤바 · 키보드 · 앵커)으로 움직이면 따라가기를 멈추고 현재 위치에 맞춘다
    const onScroll = () => {
      if (frame && Math.abs(window.scrollY - current) < 2) return; // 우리가 움직인 것
      if (frame) stop();
      target = current = window.scrollY;
    };
    const interrupt = () => {
      if (frame) stop();
      target = current = window.scrollY;
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointerdown", interrupt, { passive: true });
    window.addEventListener("keydown", interrupt);
    return () => {
      stop();
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointerdown", interrupt);
      window.removeEventListener("keydown", interrupt);
    };
  }, []);
  return null;
}
