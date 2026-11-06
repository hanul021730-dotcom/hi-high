"use client";
// SCR-P01 후기 띠 한 줄. 계속 흘러가다가 마우스를 올리면(터치는 누르고 있는 동안) 그 줄만 천천히 느려져 읽기 쉬워지고, 떼면 다시 원래 속도로 돌아온다.
// CSS 애니메이션은 속도를 부드럽게 바꿀 수 없어 위치를 직접 움직인다. 모션 줄이기면 멈춘 채로 둔다.
import { useEffect, useRef } from "react";

const LOOP_SECONDS = 80; // 한 바퀴(트랙 절반) 도는 시간
const SLOW = 0.12; // 마우스를 올렸을 때 속도 비율

export function MarqueeTrack({ dir, className, children }: { dir: "left" | "right"; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const track = ref.current;
    const row = track?.parentElement;
    if (!track || !row || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let x = 0;
    let rate = 1;
    let target = 1;
    let last = 0;
    let frame = 0;
    let visible = false;
    const step = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      rate += (target - rate) * Math.min(1, dt * 4);
      const half = track.scrollWidth / 2;
      if (half > 0) {
        x = (x + (half / LOOP_SECONDS) * rate * dt) % half;
        track.style.transform = `translate3d(${dir === "left" ? -x : x - half}px, 0, 0)`;
      }
      frame = visible ? requestAnimationFrame(step) : 0;
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      if (visible && !frame) {
        last = 0;
        frame = requestAnimationFrame(step);
      }
    });
    io.observe(row);
    const slow = () => (target = SLOW);
    const resume = () => (target = 1);
    track.addEventListener("pointerenter", slow);
    track.addEventListener("pointerleave", resume);
    track.addEventListener("pointercancel", resume);
    track.dataset.driven = "";
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      track.removeEventListener("pointerenter", slow);
      track.removeEventListener("pointerleave", resume);
      track.removeEventListener("pointercancel", resume);
    };
  }, [dir]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
