"use client";
// SCR-P01 홈 버티컬 스크롤 스토리 (FN-P02, P04): 소개 → 부서 → 운영 기록 → 회원 수 → 일정을 가느다란 초록 선 하나로 잇는다.
// 선은 data-anchor 요소들의 실제 위치로 매번 계산해 그린다(콘텐츠 뒤, 글자 · 버튼을 피해 지나감).
// 스크롤 규칙: 입력을 가로채거나 화면을 고정하지 않는다. 진행도는 스크롤 위치를 바로 따라가되 줄어들지 않는다(한 번 완성되면 유지,
// 위로 올라가도 되감지 않음). 이미 지나친 구간은 즉시 최종 상태. 모션 줄이기 · 스크립트 실패 시에는 처음부터 최종 상태로 보인다.
import { useEffect, useRef } from "react";
import styles from "./story.module.css";

const DONE_KEY = "hihigh-story-done-v1";
const MOBILE = "(max-width: 700px)";
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => 1 - Math.pow(1 - v, 3);

type Seg = { d: string; y0: number; y1: number; el?: SVGPathElement; p: number };
type Box = { x: number; y: number; w: number; h: number; cx: number; cy: number; top: number; bottom: number };

export function StoryFlow({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const wrap = root.current;
    const canvas = svg.current;
    if (!wrap || !canvas) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let remembered = false;
    try {
      remembered = sessionStorage.getItem(DONE_KEY) === "1";
    } catch {}
    const settled = reduce || remembered;

    const rises = Array.from(wrap.querySelectorAll<HTMLElement>("[data-rise]"));
    const records = wrap.querySelector<HTMLElement>("[data-stage='records']");
    const members = wrap.querySelector<HTMLElement>("[data-stage='members']");
    const counters = Array.from(wrap.querySelectorAll<HTMLElement>("[data-to]"));
    const stage = { records: settled ? 1 : 0, members: settled ? 1 : 0 };
    let segs: Seg[] = [];
    let track: Seg | null = null;
    let nodes: { el: HTMLElement; f: number }[] = [];
    let dots: { el: HTMLElement; y: number }[] = [];
    let trackY = 0;
    let groupY = 0;
    let frame = 0;

    const box = (el: Element | null, origin: DOMRect): Box | null => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const x = r.left - origin.left;
      const y = r.top - origin.top;
      return { x, y, w: r.width, h: r.height, cx: x + r.width / 2, cy: y + r.height / 2, top: y, bottom: y + r.height };
    };
    const all = (name: string, origin: DOMRect) =>
      Array.from(wrap.querySelectorAll(`[data-anchor='${name}']`))
        .map((el) => box(el, origin))
        .filter((b): b is Box => !!b && b.w + b.h > 0);
    const curve = (x0: number, y0: number, x1: number, y1: number) => {
      const m = (y0 + y1) / 2;
      return `M${x0.toFixed(1)} ${y0.toFixed(1)} C${x0.toFixed(1)} ${m.toFixed(1)} ${x1.toFixed(1)} ${m.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
    };
    const line = (x0: number, y0: number, x1: number, y1: number) =>
      `M${x0.toFixed(1)} ${y0.toFixed(1)} L${x1.toFixed(1)} ${y1.toFixed(1)}`;

    /** 앵커 위치로 선을 다시 만든다(처음, 크기 변경, 상세 펼침 때). 이전 진행도는 같은 순서의 선에 이어 쓴다. */
    const build = () => {
      const origin = wrap.getBoundingClientRect();
      const W = origin.width;
      const H = origin.height;
      const rail = Number.parseFloat(getComputedStyle(wrap).getPropertyValue("--rail")) || 28;
      const mobile = window.matchMedia(MOBILE).matches;
      const start = box(wrap.querySelector("[data-anchor='start']"), origin);
      const split = box(wrap.querySelector("[data-anchor='split']"), origin);
      const icons = all("dept-icon", origin);
      const ends = all("dept-end", origin);
      const merge = box(wrap.querySelector("[data-anchor='merge']"), origin);
      const nodeBoxes = all("node", origin);
      const cum = box(wrap.querySelector("[data-anchor='group-cum']"), origin);
      const cur = box(wrap.querySelector("[data-anchor='group-cur']"), origin);
      const schedule = box(wrap.querySelector("[data-anchor='schedule']"), origin);
      const dotBoxes = all("dot", origin);
      const last = dotBoxes.at(-1) ?? schedule;
      if (!start || nodeBoxes.length < 3) return;
      const n0 = nodeBoxes[0]!;
      const n2 = nodeBoxes[2]!;
      trackY = n0.cy;
      groupY = (cum ?? cur)?.top ?? trackY + 200;

      const next: Omit<Seg, "p">[] = [];
      const push = (d: string, y0: number, y1: number) => next.push({ d, y0, y1 });
      const endY = last ? last.cy : H - 20;

      if (mobile) {
        // 모바일: 왼쪽 레일 하나 + 타임라인 가로선
        push(line(rail, start.top, rail, n0.cy), start.top, n0.cy);
        push(line(rail, n0.cy, rail, endY), n0.cy, endY);
      } else {
        const sy = split ? split.cy : (icons[0]?.top ?? n0.top) - 60;
        push(line(rail, start.top, rail, sy), start.top, sy);
        icons.forEach((ic) => push(curve(rail, sy, ic.cx, ic.top - 4), sy, ic.top - 4));
        const my = merge ? merge.cy : n0.top - 80;
        ends.forEach((en) => push(curve(en.cx, en.top, rail, my), en.top, my));
        push(line(rail, my, rail, n0.cy), my, n0.cy);
        if (cum && cur) {
          push(curve(nodeBoxes[0]!.cx, n0.cy, cum.cx, cum.top), n0.cy, cum.top);
          push(curve(nodeBoxes[1]!.cx, n0.cy, cum.cx, cum.top), n0.cy, cum.top);
          push(curve(n2.cx, n0.cy, cur.cx, cur.top), n0.cy, cur.top);
          const sy2 = schedule ? schedule.top : endY;
          push(curve(cum.cx, cum.bottom, rail, sy2), cum.bottom, sy2);
          push(curve(cur.cx, cur.bottom, rail, sy2), cur.bottom, sy2);
          push(line(rail, sy2, rail, endY), sy2, endY);
        }
      }

      // 이전 진행도 이어 받기
      const old = segs;
      segs = next.map((s, i) => ({ ...s, p: settled ? 1 : (old[i]?.p ?? 0) }));
      const oldTrack = track?.p ?? stage.records;
      track = { d: line(n0.cx, n0.cy, n2.cx, n2.cy), y0: n0.cy, y1: n0.cy, p: oldTrack };
      nodes = nodeBoxes.map((nb, i) => ({
        el: wrap.querySelectorAll<HTMLElement>("[data-anchor='node']")[i]!,
        f: (nb.cx - n0.cx) / Math.max(1, n2.cx - n0.cx),
      }));
      dots = dotBoxes.map((db, i) => ({ el: wrap.querySelectorAll<HTMLElement>("[data-anchor='dot']")[i]!, y: db.cy }));

      canvas.setAttribute("viewBox", `0 0 ${W.toFixed(0)} ${H.toFixed(0)}`);
      canvas.replaceChildren();
      const ns = "http://www.w3.org/2000/svg";
      for (const s of [...segs, track]) {
        const el = document.createElementNS(ns, "path");
        el.setAttribute("d", s.d);
        el.setAttribute("pathLength", "1");
        el.setAttribute("class", s === track ? styles.trackPath! : styles.path!);
        canvas.appendChild(el);
        s.el = el;
      }
      paint();
    };

    const paint = () => {
      for (const s of segs) s.el?.style.setProperty("stroke-dashoffset", (1 - s.p).toFixed(4));
      if (track) track.el?.style.setProperty("stroke-dashoffset", (1 - stage.records).toFixed(4));
      for (const n of nodes) n.el.toggleAttribute("data-on", stage.records >= n.f - 0.001);
      records?.style.setProperty("--p", stage.records.toFixed(4));
      members?.style.setProperty("--p", stage.members.toFixed(4));
      for (const c of counters) {
        const which = c.closest("[data-stage]") === members ? stage.members : stage.records;
        const from = Number(c.dataset.from ?? 0);
        const to = Number(c.dataset.to);
        const v = Math.round(from + (to - from) * ease(which));
        const text = c.dataset.locale ? v.toLocaleString("ko-KR") : String(v);
        if (c.textContent !== text) c.textContent = text;
      }
    };

    const update = () => {
      frame = 0;
      const vh = window.innerHeight;
      const origin = wrap.getBoundingClientRect();
      const head = vh * 0.78 - origin.top; // 화면 78% 높이 = 선이 그려지는 머리
      for (const s of segs) {
        const span = Math.max(1, s.y1 - s.y0);
        s.p = Math.max(s.p, clamp01((head - s.y0) / span));
      }
      stage.records = Math.max(stage.records, clamp01((head - trackY + vh * 0.2) / (vh * 0.5)));
      stage.members = Math.max(stage.members, clamp01((head - groupY + vh * 0.05) / (vh * 0.55)));
      for (const d of dots) d.el.toggleAttribute("data-on", d.el.hasAttribute("data-on") || head >= d.y);

      for (const el of rises) {
        if (el.hasAttribute("data-in")) continue;
        const r = el.getBoundingClientRect();
        if (r.top < vh * 0.92) {
          if (r.bottom < 0) el.setAttribute("data-instant", "");
          el.setAttribute("data-in", "");
        }
      }
      paint();
      if (stage.records === 1 && stage.members === 1) {
        try {
          sessionStorage.setItem(DONE_KEY, "1");
        } catch {}
      }
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    try {
      if (settled) {
        for (const el of rises) {
          el.setAttribute("data-in", "");
          el.setAttribute("data-instant", "");
        }
      }
      build();
      update();
      if (!reduce) wrap.setAttribute("data-ready", "");
    } catch (error) {
      // 연출이 실패해도 콘텐츠는 그대로 보이게 둔다
      wrap.removeAttribute("data-ready");
      console.warn("story-flow init failed", error);
      return;
    }

    let rebuild = 0;
    const requestBuild = () => {
      cancelAnimationFrame(rebuild);
      rebuild = requestAnimationFrame(() => {
        build();
        update();
      });
    };
    const resize = new ResizeObserver(requestBuild);
    resize.observe(wrap);
    wrap.addEventListener("toggle", requestBuild, true);
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", requestBuild);
    document.fonts?.ready.then(requestBuild).catch(() => {});
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(rebuild);
      resize.disconnect();
      wrap.removeEventListener("toggle", requestBuild, true);
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", requestBuild);
    };
  }, []);

  return (
    <div ref={root} className={styles.story}>
      <svg ref={svg} className={styles.lines} aria-hidden preserveAspectRatio="none" />
      {children}
    </div>
  );
}
