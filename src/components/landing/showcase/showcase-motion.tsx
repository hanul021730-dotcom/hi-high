"use client";
// SCR-P01 홈 쇼케이스 움직임. 스크롤을 가로채거나 멈추지 않는다.
// 1) [data-fill]: 문단 단어가 스크롤과 함께 차례로 진해진다(--p, 위로 올리면 되돌아감).
// 2) [data-up]: 화면에 들어오면 한 번 올라온다. 이미 지나친 것은 바로 보인다.
// 3) [data-tone]: 화면 가운데 구간의 색을 바깥 구역(.landing-showcase)에 붙여 배경이 부드럽게 바뀐다. 레퍼런스: mandl.design.
// 4) [data-chapter]: 오른쪽 진행 바(구간마다 한 칸, 지금 구간 이름 표시).
//    BL-81: 이름은 한글(KOREAN). 구간 안의 [data-sublabel](환영 · 차별점)이 가운데에 오면 그 이름을 보여 준다.
// 아래는 스크롤 위치를 목표로 삼아 진행도를 부드럽게 따라간다(보간 — 휠 단위로 끊기지 않고, 스크롤이 멈춰도 끝까지 이어서 움직임).
// 5) [data-reveal-stage]: 마지막 화면이 셔터처럼 아래에서 올라온다(--r). 레퍼런스: grail-app.com.
// 6) 건너뛰기(BL-49): 긴 스크롤 구간(Teams의 부서 카드) 동안 오른쪽 아래에 "후기로 ↓" 버튼(About은 D-02부터 짧아져 뺌).
//    누르면 다음 구간 맨 위로 바로 이동한다. 진행 바의 칸도 버튼이라 눌러서 원하는 구간으로 갈 수 있다.
// 모션 줄이기 · 스크립트 실패 시에는 최종 상태(숨김은 [data-ready]일 때만).
import { useEffect, useRef } from "react";
import styles from "./showcase.module.css";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => v * v * (3 - 2 * v);
const CHAPTERS = ["About", "Teams", "Moments", "Join"] as const;
/** 진행 바 · 건너뛰기 버튼에 읽어 주는 이름 */
const KOREAN: Record<string, string> = { About: "소개", Teams: "부서 소개", Moments: "후기", Join: "함께하기" };
/** 이 구간에 있는 동안 건너뛰기 버튼을 띄운다(긴 스크롤 구간만) */
// D-02(2026-11-16): About의 긴 성장 이야기가 한 화면짜리 기수 막대로 바뀌어 About에서는 건너뛰기를 띄우지 않는다
const SKIPPABLE = new Set(["Teams"]);

/** 구간 맨 위로 바로 이동(부드럽게 지나가면 중간 장면이 전부 재생되므로 한 번에). 키보드 사용자를 위해 제목에 초점을 옮긴다. */
function jumpTo(section: HTMLElement) {
  const top = Math.round(section.getBoundingClientRect().top + window.scrollY);
  window.scrollTo({ top, behavior: "instant" });
  const heading = section.querySelector<HTMLElement>("h2, [id$='-title']");
  if (heading) {
    if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
  }
}

type Driven = { target: number; shown: number; rate: number; measure: (vh: number) => number; paint: (p: number) => void };

export function ShowcaseMotion({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);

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
    const subs = Array.from(wrap.querySelectorAll<HTMLElement>("[data-sublabel]"));
    const skip = skipRef.current;
    const skipText = skip?.querySelector<HTMLElement>("[data-skip-text]") ?? null;
    let skipFrom = -1;
    let reveal = 0;
    // 진행 바 칸 · 건너뛰기 버튼 누르기
    const onSeg = (event: MouseEvent) => {
      const name = (event.currentTarget as HTMLElement).dataset.seg;
      const section = chapters.find((el) => el.dataset.chapter === name);
      if (section) jumpTo(section);
    };
    const onSkip = () => {
      const next = chapters[skipFrom + 1];
      if (next) jumpTo(next);
    };
    for (const seg of allSegs) seg.addEventListener("click", onSeg);
    skip?.addEventListener("click", onSkip);

    // ── 보간으로 움직이는 것들 ──
    const driven: Driven[] = [];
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
          document.querySelector(".gnav")?.classList.toggle("is-away", p > 0.85);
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
        // 겹쳐 있으면 안쪽(문서 순서상 나중) 구간의 색을 쓴다(부서 장마다 색이 바뀜)
        const active = toned.filter((el) => {
          const r = el.getBoundingClientRect();
          return r.top <= mid && r.bottom > mid;
        }).pop();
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
          const chapter = chapters[current]!;
          // 구간 안의 작은 구간(환영 · 차별점)이 가운데에 있으면 그 이름, 아니면 구간의 한글 이름
          const sub = subs.filter((el) => chapter.contains(el)).find((el) => {
            const r = el.getBoundingClientRect();
            return r.top <= mid && r.bottom > mid;
          });
          const key = chapter.dataset.chapter ?? "";
          const name = sub?.dataset.sublabel ?? KOREAN[key] ?? key;
          if (label.textContent !== name) label.textContent = name;
          label.style.setProperty("--at", String(current));
        }
        segs.forEach((seg, i) => seg?.toggleAttribute("aria-current", i === current));
      }
      // 건너뛰기: 긴 구간(About · Teams) 안에 있는 동안. 2026-11-10 BL-49b: 지표가 올라가는 끝부분에서도 누를 수 있게
      // 구간이 거의 끝날 때(남은 거리 화면 0.1장)까지 보이고, 구간에 들어서자마자(소개 문장부터) 뜬다.
      if (skip) {
        // 지금 구간(가운데 선 기준)을 먼저 고른 뒤 그 구간으로 판단한다(한 박자 늦게 뜨던 문제)
        const idx = chapters.findIndex((el) => {
          const r = el.getBoundingClientRect();
          return r.top <= mid && r.bottom > mid;
        });
        if (idx >= 0 && idx !== skipFrom) {
          skipFrom = idx;
          const next = chapters[idx + 1]?.dataset.chapter;
          if (skipText && next) skipText.textContent = `${KOREAN[next] ?? next}로`;
          if (next) skip.setAttribute("aria-label", `${KOREAN[chapters[idx]!.dataset.chapter ?? ""] ?? ""} 건너뛰고 ${KOREAN[next] ?? next}로 이동`);
        }
        const here = idx >= 0 ? chapters[idx] : undefined;
        const name = here?.dataset.chapter ?? "";
        let show = false;
        if (here && SKIPPABLE.has(name) && idx + 1 < chapters.length) {
          const r = here.getBoundingClientRect();
          show = r.bottom - vh > vh * 0.1;
        }
        if (skip.hasAttribute("data-on") !== show) {
          skip.toggleAttribute("data-on", show);
          skip.tabIndex = show ? 0 : -1;
          skip.setAttribute("aria-hidden", show ? "false" : "true");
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
      document.querySelector(".gnav")?.classList.remove("is-away");
      document.documentElement.removeAttribute("data-topbar-away");
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      for (const seg of allSegs) seg.removeEventListener("click", onSeg);
      skip?.removeEventListener("click", onSkip);
    };
  }, []);

  return (
    <div ref={root} className={styles.showcase}>
      <nav ref={bar} className={styles.progress} aria-label="홈 구간 바로 가기">
        <span className={styles.progressLabel} data-label aria-hidden />
        <div className={styles.progressSegs}>
          {CHAPTERS.map((name) => (
            <button key={name} type="button" className={styles.progressSeg} data-seg={name} aria-label={`${KOREAN[name]}로 이동`} />
          ))}
        </div>
      </nav>
      <button ref={skipRef} type="button" className={styles.skip} tabIndex={-1} aria-hidden="true">
        <span data-skip-text>부서 소개로</span>
        <span className={styles.skipArrow} aria-hidden>
          ↓
        </span>
      </button>
      {children}
    </div>
  );
}
