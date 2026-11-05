"use client";
// 공개 페이지 마우스 휠 부드럽게(FN-C01 보조). 일반 마우스 휠은 한 칸에 100px씩 뚝뚝 끊겨 움직이므로,
// 휠 한 칸의 이동량을 목표로 쌓아 두고 매 프레임 조금씩 따라가 미끄러지듯 스크롤한다.
// 터치패드 · 터치 · 키보드 · 스크롤바 끌기는 원래대로 두고(이미 부드러움), 운영진 화면 · 모션 줄이기 · Ctrl 확대 · 안쪽 스크롤 영역은 건드리지 않는다.
// 자석: 홈의 [data-snap] 자리에서 한 번씩 멈춘다. 같은 묶음(data-snap="teams" 등) 사이에서는 휠 한 번에 한 장씩 넘어가고,
// 터치패드로 묶음 사이에 멈춰 두면 가까운 자리로 부드럽게 붙는다. (휴대폰은 CSS scroll-snap이 맡는다)
import { useEffect } from "react";

const FOLLOW = 6.5; // 따라가는 빠르기(클수록 빨리 멈춤). 작을수록 길게 미끄러진다.
const SETTLE_MS = 180; // 터치패드 스크롤이 멈춘 뒤 자석이 붙기까지

type Anchor = { y: number; g: string };
/** 지금 페이지의 멈추는 자리(문서 기준 y, 묶음 이름) */
function anchors(): Anchor[] {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return Array.from(document.querySelectorAll<HTMLElement>("[data-snap]"))
    .map((el) => ({ y: Math.min(max, Math.round(el.getBoundingClientRect().top + window.scrollY)), g: el.dataset.snap ?? "" }))
    .sort((a, b) => a.y - b.y);
}
/** y 바로 앞뒤 자리. 둘이 같은 묶음이면 그 사이는 "잠긴" 구간(머물지 않고 한 장씩) */
function around(list: Anchor[], y: number) {
  let i = list.findIndex((a) => a.y > y + 1);
  if (i < 0) i = list.length;
  const after = list[i];
  const at = list[i - 1] && Math.abs(list[i - 1]!.y - y) <= 1 ? list[i - 1] : undefined;
  const before = at ? list[i - 2] : list[i - 1];
  return { before, at, after };
}
const locked = (a?: Anchor, b?: Anchor) => Boolean(a && b && a.g && a.g === b.g);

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
    let holdUntil = 0; // 자석으로 붙는 동안 다음 휠을 잠깐 무시(빨리 굴려도 한 장씩)
    let settle = 0;
    let pressed = false;
    const fine = window.matchMedia("(pointer: fine)").matches;

    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const glide = (to: number) => {
      target = to;
      if (!frame) {
        current = window.scrollY;
        last = 0;
        frame = requestAnimationFrame(step);
      }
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
      clearTimeout(settle);
      if (event.timeStamp < holdUntil) return;
      const unit = event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? window.innerHeight : 1;
      if (!frame) target = current = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      let next = Math.min(max, Math.max(0, target + event.deltaY * unit));
      const list = anchors();
      if (list.length) {
        const down = event.deltaY > 0;
        const { before, at, after } = around(list, target);
        const ahead = down ? after : before;
        const behind = at ?? (down ? before : after);
        if (ahead && locked(behind, ahead)) {
          // 같은 묶음 안: 한 번에 다음 장으로
          next = ahead.y;
          holdUntil = event.timeStamp + 650;
        } else if (ahead && (down ? next > ahead.y : next < ahead.y)) {
          // 자유 구간: 자리를 지나치지 않고 거기서 멈춘다
          next = ahead.y;
          holdUntil = event.timeStamp + 420;
        }
      }
      glide(next);
    };
    // 휠 말고 다른 방법(스크롤바 · 키보드 · 앵커)으로 움직이면 따라가기를 멈추고 현재 위치에 맞춘다
    const onScroll = () => {
      if (frame && Math.abs(window.scrollY - current) < 2) return; // 우리가 움직인 것
      if (frame) stop();
      target = current = window.scrollY;
      // 터치패드 · 키보드로 묶음 사이에 멈추면 가까운 자리로 붙는다
      clearTimeout(settle);
      if (fine) settle = window.setTimeout(snapNearest, SETTLE_MS);
    };
    const snapNearest = () => {
      if (frame || pressed) return;
      const y = window.scrollY;
      const { before, at, after } = around(anchors(), y);
      if (at || !locked(before, after)) return;
      glide(y - before!.y < after!.y - y ? before!.y : after!.y);
    };
    const interrupt = () => {
      if (frame) stop();
      target = current = window.scrollY;
    };
    const onDown = () => {
      pressed = true;
      clearTimeout(settle);
      interrupt();
    };
    const onUp = () => {
      pressed = false;
      if (fine) settle = window.setTimeout(snapNearest, SETTLE_MS);
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("keydown", interrupt);
    return () => {
      stop();
      clearTimeout(settle);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("keydown", interrupt);
    };
  }, []);
  return null;
}
