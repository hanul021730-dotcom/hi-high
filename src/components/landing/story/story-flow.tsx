"use client";
// SCR-P01 홈 버티컬 스크롤 스토리 (FN-P02, P04). 가운데로 내려오는 초록 선 하나가 소개 → 부서 → 운영 기록 → 회원 수 → 일정을 잇는다.
// 첫 화면 아래로 내리면 시작점이 '통' 생기고 선이 자란다. 글 블록(data-block) 앞에서 작은 점으로 끊기고, 블록 아래 가운데에서 다시 이어진다.
// 부서에서는 세 갈래로 갈라져 아이콘에 닿고(닿으면 아이콘이 튀어나옴), 다시 가운데로 모인다.
// 운영 기록은 화면에 잠깐 머무는 장면이다(배경 연도 · 가로선 · 숫자가 차오르고, 다 찬 상태를 보여 준 뒤 지나감). 회원 수는 숫자만 올라간다.
// 스크롤 규칙: 입력을 가로채지 않는다. 진행도는 스크롤을 부드럽게(빠르면 즉시) 따라가고 줄어들지 않는다. 한 번 완성되면 되감지 않는다.
// 모바일은 같은 가운데 선, 세 부서를 세로로 차례로 지난다. 모션 줄이기 · 스크립트 실패 시에는 처음부터 최종 상태.
import { useEffect, useRef } from "react";
import styles from "./story.module.css";

const DONE_KEY = "hihigh-story-done-v3";
const NS = "http://www.w3.org/2000/svg";
const GAP = 34;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => 1 - Math.pow(1 - v, 3);

type Seg = {
  d: string;
  y0: number;
  y1: number;
  target: number;
  shown: number;
  el?: SVGPathElement;
  len?: number;
  arrive?: Element;
  capStart?: SVGCircleElement;
  capEnd?: SVGCircleElement;
};
type Box = { cx: number; cy: number; top: number; bottom: number };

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
    const scene = wrap.querySelector<HTMLElement>("[data-stage='records']");
    const members = wrap.querySelector<HTMLElement>("[data-stage='members']");
    const counters = Array.from(wrap.querySelectorAll<HTMLElement>("[data-to]"));
    const nodes = Array.from(wrap.querySelectorAll<HTMLElement>("[data-node]"));
    const stage = { rec: settled ? 1 : 0, mem: settled ? 1 : 0, shownRec: settled ? 1 : 0, shownMem: settled ? 1 : 0 };
    let segs: Seg[] = [];
    let startY = 0;
    let startDot: SVGCircleElement | null = null;
    let heads: SVGCircleElement[] = [];
    let started = settled;
    let frame = 0;

    const f = (v: number) => v.toFixed(1);
    const box = (el: Element, origin: DOMRect): Box => {
      const r = el.getBoundingClientRect();
      const y = r.top - origin.top;
      return { cx: r.left - origin.left + r.width / 2, cy: y + r.height / 2, top: y, bottom: y + r.height };
    };
    const curve = (x0: number, y0: number, x1: number, y1: number, bend = 0.6) => {
      const dy = y1 - y0;
      return `M${f(x0)} ${f(y0)} C${f(x0)} ${f(y0 + dy * bend)} ${f(x1)} ${f(y1 - dy * bend)} ${f(x1)} ${f(y1)}`;
    };
    const line = (x: number, y0: number, y1: number) => `M${f(x)} ${f(y0)} L${f(x)} ${f(y1)}`;
    const circle = (cx: number, cy: number, r: number, cls?: string) => {
      const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", f(cx));
      c.setAttribute("cy", f(cy));
      c.setAttribute("r", String(r));
      c.setAttribute("class", cls ?? "");
      return c;
    };

    /** 앵커 위치로 선을 다시 만든다(처음, 크기 변경, 상세 펼침 때). 진행도는 같은 순서의 선에 이어 쓴다. */
    const build = () => {
      const origin = wrap.getBoundingClientRect();
      const W = origin.width;
      const H = origin.height;
      const C = W / 2;
      const start = wrap.querySelector("[data-anchor='start']");
      const blocks = Array.from(wrap.querySelectorAll("[data-block]")).map((el) => box(el, origin));
      const iconEls = Array.from(wrap.querySelectorAll("[data-anchor='dept-icon']"));
      const icons = iconEls.map((el) => box(el, origin));
      const bodies = Array.from(wrap.querySelectorAll("[data-anchor='dept-body']")).map((el) => box(el, origin));
      if (!start || blocks.length < 4 || icons.length !== 3 || bodies.length !== 3) return;
      const [about, teamsHead, rec, sched] = blocks as [Box, Box, Box, Box];
      startY = box(start, origin).top;

      const next: Seg[] = [];
      const push = (d: string, y0: number, y1: number, extra: Partial<Seg> = {}) =>
        y1 - y0 > 4 && next.push({ d, y0, y1, target: 0, shown: 0, ...extra });

      push(line(C, startY, about.top - GAP), startY, about.top - GAP);
      push(line(C, about.bottom + GAP, teamsHead.top - GAP), about.bottom + GAP, teamsHead.top - GAP);
      const stacked = icons[1]!.top > icons[0]!.bottom;
      if (stacked) {
        // 모바일: 가운데 선이 세 부서를 차례로 지난다
        let y = teamsHead.bottom + GAP;
        icons.forEach((ic, i) => {
          push(line(C, y, ic.top - 4), y, ic.top - 4, { arrive: iconEls[i] });
          y = bodies[i]!.bottom + GAP;
        });
        push(line(C, y, rec.top - GAP), y, rec.top - GAP);
      } else {
        const y = teamsHead.bottom + GAP;
        icons.forEach((ic, i) =>
          push(Math.abs(ic.cx - C) < 2 ? line(C, y, ic.top - 4) : curve(C, y, ic.cx, ic.top - 4), y, ic.top - 4, { arrive: iconEls[i] }),
        );
        bodies.forEach((b) => push(Math.abs(b.cx - C) < 2 ? line(C, b.bottom + GAP, rec.top - GAP) : curve(b.cx, b.bottom + GAP, C, rec.top - GAP), b.bottom + GAP, rec.top - GAP));
      }
      push(line(C, rec.bottom + GAP, sched.top - GAP), rec.bottom + GAP, sched.top - GAP);

      const old = segs;
      segs = next.map((s, i) => {
        const t = settled ? 1 : (old[i]?.target ?? 0);
        return { ...s, target: t, shown: settled ? 1 : (old[i]?.shown ?? t) };
      });

      canvas.setAttribute("viewBox", `0 0 ${W.toFixed(0)} ${H.toFixed(0)}`);
      canvas.replaceChildren();
      for (const s of segs) {
        const el = document.createElementNS(NS, "path");
        el.setAttribute("d", s.d);
        el.setAttribute("class", styles.path ?? "");
        canvas.appendChild(el);
        s.el = el;
        s.len = el.getTotalLength();
        el.style.strokeDasharray = `${s.len.toFixed(1)} ${(s.len + 2).toFixed(1)}`;
        const a = el.getPointAtLength(0);
        const b = el.getPointAtLength(s.len);
        if (s.y0 > startY + 1) {
          s.capStart = circle(a.x, a.y, 3.5, styles.cap);
          canvas.appendChild(s.capStart);
        }
        if (!s.arrive) {
          s.capEnd = circle(b.x, b.y, 3.5, styles.cap);
          canvas.appendChild(s.capEnd);
        }
      }
      startDot = circle(C, startY, 7, styles.startDot);
      canvas.appendChild(startDot);
      heads = Array.from({ length: 3 }, () => {
        const c = circle(0, 0, 5, styles.head);
        canvas.appendChild(c);
        return c;
      });
      paint();
    };

    const paint = () => {
      startDot?.toggleAttribute("data-on", started);
      let h = 0;
      for (const s of segs) {
        const len = s.len ?? 0;
        s.el?.style.setProperty("stroke-dashoffset", (len * (1 - s.shown)).toFixed(1));
        s.capStart?.toggleAttribute("data-on", s.shown > 0.003);
        s.capEnd?.toggleAttribute("data-on", s.shown >= 0.99);
        if (s.arrive && s.shown >= 0.985) s.arrive.setAttribute("data-on", "");
        if (s.shown > 0.003 && s.shown < 0.99 && h < heads.length && s.el) {
          const pt = s.el.getPointAtLength(len * s.shown);
          const c = heads[h++]!;
          c.setAttribute("cx", f(pt.x));
          c.setAttribute("cy", f(pt.y));
          c.setAttribute("data-on", "");
        }
      }
      for (; h < heads.length; h++) heads[h]!.removeAttribute("data-on");
      scene?.style.setProperty("--p", stage.shownRec.toFixed(4));
      members?.style.setProperty("--p", stage.shownMem.toFixed(4));
      for (const n of nodes) if (stage.shownRec >= Number(n.dataset.node) - 0.002) n.setAttribute("data-on", "");
      for (const c of counters) {
        const p = c.closest("[data-stage]") === members ? stage.shownMem : stage.shownRec;
        const from = Number(c.dataset.from ?? 0);
        const to = Number(c.dataset.to);
        const v = Math.round(from + (to - from) * ease(p));
        const text = c.dataset.locale ? v.toLocaleString("ko-KR") : String(v);
        if (c.textContent !== text) c.textContent = text;
      }
    };

    /** 스크롤 위치로 목표 진행도를 정한다(줄지 않음). */
    const measure = () => {
      const vh = window.innerHeight;
      const origin = wrap.getBoundingClientRect();
      const head = vh * 0.62 - origin.top;
      if (startY + origin.top < vh * 0.86) started = true;
      for (const s of segs) {
        s.target = Math.max(s.target, clamp01((head - s.y0) / Math.max(1, s.y1 - s.y0)));
        if (s.y1 + origin.top < 0) s.target = 1;
      }
      if (scene) {
        const r = scene.getBoundingClientRect();
        const run = scene.offsetHeight - vh;
        // 장면이 화면에 붙은 동안 앞 70%에서 차오르고, 나머지는 다 찬 상태를 보여 준다
        const p = run > vh * 0.2 ? -r.top / (run * 0.7) : (vh * 0.8 - r.top) / (vh * 0.5);
        stage.rec = Math.max(stage.rec, clamp01(p));
        if (r.bottom < 0) stage.rec = 1;
      }
      if (members) {
        const r = members.getBoundingClientRect();
        stage.mem = Math.max(stage.mem, clamp01((vh * 0.9 - r.top) / (vh * 0.45)));
        if (r.bottom < 0) stage.mem = 1;
      }
      for (const el of rises) {
        if (el.hasAttribute("data-in")) continue;
        const r = el.getBoundingClientRect();
        if (r.top < vh * 0.9) {
          if (r.bottom < 0) el.setAttribute("data-instant", "");
          el.setAttribute("data-in", "");
        }
      }
    };

    /** 보이는 진행도를 목표로 부드럽게 옮긴다. 차이가 크면(빠른 스크롤) 크게 건너뛴다. */
    const approach = (shown: number, target: number, k = 0.14) => {
      const gap = target - shown;
      if (gap <= 0.0015) return target;
      if (gap > 0.6) return target - 0.25;
      return shown + gap * k;
    };

    const tick = () => {
      frame = 0;
      measure();
      let moving = false;
      for (const s of segs) {
        s.shown = approach(s.shown, s.target);
        if (s.shown !== s.target) moving = true;
      }
      stage.shownRec = approach(stage.shownRec, stage.rec, 0.12);
      stage.shownMem = approach(stage.shownMem, stage.mem, 0.12);
      if (stage.shownRec !== stage.rec || stage.shownMem !== stage.mem) moving = true;
      paint();
      if (stage.rec === 1 && stage.mem === 1 && segs.every((s) => s.target === 1)) {
        try {
          sessionStorage.setItem(DONE_KEY, "1");
        } catch {}
      }
      if (moving) frame = requestAnimationFrame(tick);
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };

    try {
      if (settled) {
        for (const el of rises) {
          el.setAttribute("data-in", "");
          el.setAttribute("data-instant", "");
        }
        for (const el of wrap.querySelectorAll("[data-anchor='dept-icon'], [data-node]")) el.setAttribute("data-on", "");
      }
      build();
      measure();
      for (const s of segs) s.shown = s.target;
      stage.shownRec = stage.rec;
      stage.shownMem = stage.mem;
      for (const el of rises) if (el.hasAttribute("data-in")) el.setAttribute("data-instant", "");
      paint();
      if (!reduce) wrap.setAttribute("data-ready", "");
    } catch (error) {
      wrap.removeAttribute("data-ready");
      console.warn("story-flow init failed", error);
      return;
    }

    let rebuild = 0;
    const requestBuild = () => {
      cancelAnimationFrame(rebuild);
      rebuild = requestAnimationFrame(() => {
        build();
        request();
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
