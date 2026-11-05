"use client";
// SCR-P01 홈 쇼케이스 움직임. 스크롤을 가로채거나 멈추지 않는다.
// 1) [data-fill]: 문단 단어가 스크롤과 함께 차례로 진해진다(--p, 위로 올리면 되돌아감).
// 2) [data-up]: 화면에 들어오면 한 번 올라온다. 이미 지나친 것은 바로 보인다.
// 3) [data-tone]: 화면 가운데 구간의 색을 바깥 구역(.landing-showcase)에 붙여 배경이 부드럽게 바뀐다. 레퍼런스: mandl.design.
// 4) [data-chapter]: 오른쪽 진행 바(구간마다 한 칸, 지금 구간 이름 표시).
// 아래 셋은 스크롤 위치를 목표로 삼아 진행도를 부드럽게 따라간다(보간 — 휠 단위로 끊기지 않고, 스크롤이 멈춰도 끝까지 이어서 움직임).
// 5) [data-scene]: 화면에 머무는 인포그래픽(시계 · 사람). 바늘 · 기수 · 숫자 · 사람 아이콘이 바뀐다.
// 6) [data-slide]: 부서 박스가 오른쪽에서 왼쪽으로 밀려 들어온다(--s, 박스마다 조금씩 늦게).
// 7) [data-reveal-stage]: 마지막 화면이 셔터처럼 아래에서 올라온다(--r). 레퍼런스: grail-app.com.
// 모션 줄이기 · 스크립트 실패 시에는 최종 상태(숨김은 [data-ready]일 때만).
import { useEffect, useRef } from "react";
import styles from "./showcase.module.css";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => v * v * (3 - 2 * v);

type Driven = { target: number; shown: number; rate: number; measure: (vh: number) => number; paint: (p: number) => void };

export function ShowcaseMotion({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrap = root.current;
    const rail = bar.current;
    if (!wrap) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fills = Array.from(wrap.querySelectorAll<HTMLElement>("[data-fill]"));
    const ups = Array.from(wrap.querySelectorAll<HTMLElement>("[data-up]"));
    const toned = Array.from(wrap.querySelectorAll<HTMLElement>("[data-tone]"));
    const chapters = Array.from(wrap.querySelectorAll<HTMLElement>("[data-chapter]"));
    const host = wrap.closest<HTMLElement>(".landing-showcase");
    const allSegs = rail ? Array.from(rail.querySelectorAll<HTMLElement>("[data-seg]")) : [];
    const names = new Set(chapters.map((el) => el.dataset.chapter));
    for (const seg of allSegs) seg.hidden = !names.has(seg.dataset.seg);
    const segs = chapters.map((el) => allSegs.find((seg) => seg.dataset.seg === el.dataset.chapter));
    const label = rail?.querySelector<HTMLElement>("[data-label]") ?? null;
    let reveal = 0;

    // ── 보간으로 움직이는 것들 ──
    const driven: Driven[] = [];
    /** 화면에 붙은 장면: 붙어 있는 동안 앞 80%에서 바뀌고 나머지는 다 된 상태. */
    const pinned = (el: HTMLElement, vh: number) => {
      const r = el.getBoundingClientRect();
      const run = Math.max(1, el.offsetHeight - vh);
      return r.top > vh ? 0 : r.bottom < 0 ? 1 : clamp01(-r.top / (run * 0.8));
    };
    for (const el of wrap.querySelectorAll<HTMLElement>("[data-scene]")) {
      const nums = Array.from(el.querySelectorAll<HTMLElement>("[data-scene-to]"));
      const hours = Array.from(el.querySelectorAll<SVGGElement>(`.${styles.hour}`));
      const pops = Array.from(el.querySelectorAll<SVGElement>("[data-pop]"));
      driven.push({
        target: 0,
        shown: 0,
        rate: 0.1,
        measure: (vh) => pinned(el, vh),
        paint: (p) => {
          el.style.setProperty("--p", p.toFixed(4));
          for (const n of nums) {
            const from = Number(n.dataset.from ?? 0);
            const to = Number(n.dataset.sceneTo);
            const v = Math.round(from + (to - from) * p);
            const text = n.dataset.locale ? v.toLocaleString("ko-KR") : String(v);
            if (n.textContent !== text) n.textContent = text;
          }
          hours.forEach((h, i) => h.toggleAttribute("data-on", p * hours.length >= i + 1 - 0.001));
          const visible = pops.filter((pop) => getComputedStyle(pop).display !== "none");
          visible.forEach((pop, i) => pop.toggleAttribute("data-on", p * visible.length >= i + 1 - 0.001));
        },
      });
    }
    const slides = Array.from(wrap.querySelectorAll<HTMLElement>("[data-slide]"));
    if (slides.length) {
      const list = slides[0]!.parentElement!;
      driven.push({
        target: 0,
        shown: 0,
        rate: 0.09,
        measure: (vh) => {
          const r = list.getBoundingClientRect();
          return r.top > vh ? 0 : clamp01((vh - r.top) / (vh * 0.6));
        },
        paint: (p) => {
          slides.forEach((li, i) => li.style.setProperty("--s", smooth(clamp01(p * 1.6 - i * 0.15)).toFixed(4)));
        },
      });
    }
    for (const el of wrap.querySelectorAll<HTMLElement>("[data-reveal-stage]")) {
      driven.push({
        target: 0,
        shown: 0,
        rate: 0.075,
        measure: (vh) => {
          const r = el.getBoundingClientRect();
          const run = Math.max(1, el.offsetHeight - vh);
          return clamp01((-r.top + vh * 0.5) / (run * 0.7));
        },
        paint: (p) => {
          reveal = p;
          el.style.setProperty("--r", smooth(p).toFixed(4));
          // 셔터가 거의 다 올라오면 상단 메뉴도 위로 비켜 준다(레퍼런스 grail 마지막 화면)
          document.querySelector(".topbar")?.classList.toggle("is-away", p > 0.85);
          document.documentElement.toggleAttribute("data-topbar-away", p > 0.85);
        },
      });
    }

    let frame = 0;
    let anim = 0;
    const animate = () => {
      anim = 0;
      let moving = false;
      for (const d of driven) {
        const gap = d.target - d.shown;
        if (Math.abs(gap) < 0.001) d.shown = d.target;
        else {
          d.shown += gap * d.rate;
          moving = true;
        }
        d.paint(d.shown);
      }
      if (moving) anim = requestAnimationFrame(animate);
    };

    const update = () => {
      frame = 0;
      const vh = window.innerHeight;
      if (!reduce) {
        for (const el of fills) {
          const r = el.getBoundingClientRect();
          el.style.setProperty("--p", clamp01((vh * 0.85 - r.top) / (r.height + vh * 0.35)).toFixed(4));
        }
        for (const el of ups) {
          if (el.hasAttribute("data-in")) continue;
          const r = el.getBoundingClientRect();
          if (r.top < vh * 0.9) {
            if (r.bottom < 0) el.setAttribute("data-instant", "");
            el.setAttribute("data-in", "");
          }
        }
        for (const d of driven) d.target = d.measure(vh);
        if (!anim) anim = requestAnimationFrame(animate);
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
        // 첫 구간에 들어서면 보이고, 마지막 화면이 올라오면 숨는다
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
      // 처음에는 보간 없이 지금 위치의 상태로 맞춘다
      for (const d of driven) {
        d.target = reduce ? 1 : d.measure(window.innerHeight);
        d.shown = d.target;
        d.paint(d.shown);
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
