"use client";
// SCR-P01 홈 쇼케이스 움직임. 스크롤을 가로채거나 멈추지 않는다.
// 1) [data-fill]: 문단 단어가 스크롤과 함께 차례로 진해진다(--p, 위로 올리면 되돌아감). 레퍼런스: BOAZ About.
// 2) [data-count]: 숫자 줄이 화면에 들어오며 0에서 올라간다(한 번 오른 숫자는 유지).
// 3) [data-up]: 화면에 들어오면 한 번 올라온다. 이미 지나친 것은 바로 보인다.
// 4) [data-tone]: 화면 가운데 구간의 색을 바깥 구역(.landing-showcase)에 붙여 배경이 부드럽게 바뀐다. 레퍼런스: mandl.design.
// 5) [data-chapter]: 오른쪽 진행 바(구간마다 한 칸, 지금 구간 이름 표시).
// 6) [data-reveal-stage]: 마지막 화면이 아래에서 차오른다(--r, 되돌아감). 레퍼런스: grail-app.com.
// 7) [data-scene]: 화면에 머무는 인포그래픽(시계 · 사람). 진행도를 부드럽게 따라가며(보간) 바늘 · 기수 · 숫자 · 사람 아이콘이 바뀐다.
// 모션 줄이기 · 스크립트 실패 시에는 최종 상태(숨김은 [data-ready]일 때만).
import { useEffect, useRef } from "react";
import styles from "./showcase.module.css";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => 1 - Math.pow(1 - v, 3);

export function ShowcaseMotion({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrap = root.current;
    const rail = bar.current;
    if (!wrap) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fills = Array.from(wrap.querySelectorAll<HTMLElement>("[data-fill]"));
    const counts = Array.from(wrap.querySelectorAll<HTMLElement>("[data-count]"));
    const ups = Array.from(wrap.querySelectorAll<HTMLElement>("[data-up]"));
    const toned = Array.from(wrap.querySelectorAll<HTMLElement>("[data-tone]"));
    const chapters = Array.from(wrap.querySelectorAll<HTMLElement>("[data-chapter]"));
    const stages = Array.from(wrap.querySelectorAll<HTMLElement>("[data-reveal-stage]"));
    const host = wrap.closest<HTMLElement>(".landing-showcase");
    const counted = new Map<HTMLElement, number>(counts.map((el) => [el, reduce ? 1 : 0]));
    const allSegs = rail ? Array.from(rail.querySelectorAll<HTMLElement>("[data-seg]")) : [];
    const names = new Set(chapters.map((el) => el.dataset.chapter));
    for (const seg of allSegs) seg.hidden = !names.has(seg.dataset.seg);
    const segs = chapters.map((el) => allSegs.find((seg) => seg.dataset.seg === el.dataset.chapter));
    const label = rail?.querySelector<HTMLElement>("[data-label]") ?? null;
    const scenes = Array.from(wrap.querySelectorAll<HTMLElement>("[data-scene]")).map((el) => ({
      el,
      target: 0,
      shown: 0,
      nums: Array.from(el.querySelectorAll<HTMLElement>("[data-scene-to]")),
      hours: Array.from(el.querySelectorAll<SVGGElement>(`.${styles.hour}`)),
      pops: Array.from(el.querySelectorAll<SVGElement>("[data-pop]")),
    }));
    let frame = 0;
    let anim = 0;

    const paintScene = (sc: (typeof scenes)[number]) => {
      const p = sc.shown;
      sc.el.style.setProperty("--p", p.toFixed(4));
      for (const el of sc.nums) {
        const from = Number(el.dataset.from ?? 0);
        const to = Number(el.dataset.sceneTo);
        const v = Math.round(from + (to - from) * p);
        const text = el.dataset.locale ? v.toLocaleString("ko-KR") : String(v);
        if (el.textContent !== text) el.textContent = text;
      }
      sc.hours.forEach((h, i) => h.toggleAttribute("data-on", p * sc.hours.length >= i + 1 - 0.001));
      const visible = sc.pops.filter((el) => getComputedStyle(el).display !== "none");
      visible.forEach((el, i) => el.toggleAttribute("data-on", p * visible.length >= i + 1 - 0.001));
    };
    /** 장면 진행도를 목표까지 부드럽게 옮긴다(스크롤이 멈춰도 끝까지 이어서 움직임). */
    const animate = () => {
      anim = 0;
      let moving = false;
      for (const sc of scenes) {
        const gap = sc.target - sc.shown;
        if (Math.abs(gap) < 0.0015) sc.shown = sc.target;
        else {
          sc.shown += gap * 0.1;
          moving = true;
        }
        paintScene(sc);
      }
      if (moving) anim = requestAnimationFrame(animate);
    };

    const update = () => {
      frame = 0;
      let reveal = 0;
      const vh = window.innerHeight;
      if (!reduce) {
        for (const el of fills) {
          const r = el.getBoundingClientRect();
          el.style.setProperty("--p", clamp01((vh * 0.85 - r.top) / (r.height + vh * 0.35)).toFixed(4));
        }
        for (const el of counts) {
          const r = el.getBoundingClientRect();
          const p = r.bottom < 0 ? 1 : Math.max(counted.get(el) ?? 0, clamp01((vh * 0.95 - r.top) / (vh * 0.4)));
          counted.set(el, p);
          const to = Number(el.dataset.count);
          const text = Math.round(to * ease(p)).toLocaleString("ko-KR");
          if (el.textContent !== text) el.textContent = text;
        }
        for (const sc of scenes) {
          const r = sc.el.getBoundingClientRect();
          const run = Math.max(1, sc.el.offsetHeight - vh);
          // 화면에 붙은 동안 앞 80%에서 바뀌고, 나머지는 다 된 상태를 보여 준다
          sc.target = r.top > vh ? 0 : r.bottom < 0 ? 1 : clamp01(-r.top / (run * 0.8));
        }
        if (!anim) anim = requestAnimationFrame(animate);
        for (const el of ups) {
          if (el.hasAttribute("data-in")) continue;
          const r = el.getBoundingClientRect();
          if (r.top < vh * 0.9) {
            if (r.bottom < 0) el.setAttribute("data-instant", "");
            el.setAttribute("data-in", "");
          }
        }
        for (const el of stages) {
          const r = el.getBoundingClientRect();
          const run = Math.max(1, el.offsetHeight - vh);
          reveal = clamp01((-r.top + vh * 0.35) / (run * 0.75));
          el.style.setProperty("--r", reveal.toFixed(4));
        }
      }
      const mid = vh * 0.5;
      if (host) {
        const active = toned.find((el) => {
          const r = el.getBoundingClientRect();
          return r.top <= mid && r.bottom > mid;
        });
        const tone = active?.dataset.tone ?? "paper";
        if (host.dataset.tone !== tone) host.dataset.tone = tone;
      }
      if (rail) {
        let current = -1;
        chapters.forEach((el, i) => {
          const r = el.getBoundingClientRect();
          const fill = r.bottom < mid ? 1 : r.top > mid ? 0 : clamp01((mid - r.top) / r.height);
          segs[i]?.style.setProperty("--fill", fill.toFixed(4));
          if (r.top <= mid && r.bottom > mid) current = i;
        });
        const first = chapters[0]?.getBoundingClientRect();
        // 마지막 화면이 거의 다 차오르면 상단 메뉴도 위로 비켜 준다(레퍼런스 grail 마지막 화면)
        document.querySelector(".topbar")?.classList.toggle("is-away", reveal > 0.82);
        document.documentElement.toggleAttribute("data-topbar-away", reveal > 0.82);
        // 첫 구간에 들어서면 보이고, 마지막 화면이 차오르면 숨는다
        rail.toggleAttribute("data-on", !!first && first.top < vh * 0.6 && reveal < 0.5);
        if (label && current >= 0) {
          const name = chapters[current]!.dataset.chapter ?? "";
          if (label.textContent !== name) label.textContent = name;
          label.style.setProperty("--at", String(current));
        }
      }
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    try {
      update();
      for (const sc of scenes) {
        sc.shown = reduce ? 1 : sc.target;
        paintScene(sc);
      }
      for (const el of ups) if (el.hasAttribute("data-in")) el.setAttribute("data-instant", "");
      if (!reduce) wrap.setAttribute("data-ready", "");
    } catch (error) {
      console.warn("showcase motion init failed", error);
      return;
    }
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(anim);
      document.querySelector(".topbar")?.classList.remove("is-away");
      document.documentElement.removeAttribute("data-topbar-away");
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
    };
  }, []);

  return (
    <div ref={root} className={styles.showcase}>
      <div ref={bar} className={styles.progress} aria-hidden>
        <span className={styles.progressLabel} data-label />
        <div className={styles.progressSegs}>
          {["About", "Teams", "Schedule", "Moments", "Join"].map((name) => (
            <span key={name} className={styles.progressSeg} data-seg={name} />
          ))}
        </div>
      </div>
      {children}
    </div>
  );
}
