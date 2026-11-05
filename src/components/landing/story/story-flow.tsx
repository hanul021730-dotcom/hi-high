"use client";
// SCR-P01 홈 버티컬 스크롤 스토리 (FN-P02, P04): 소개 → 부서 → 운영 기록 → 회원 수 → 일정을 가느다란 초록 선 하나로 잇는다.
// 첫 화면 아래로 내리면 시작점이 '통' 생기고, 그 아래로 선이 자라며 끝의 빛나는 점이 길을 안내한다. 선이 닿는 부서 아이콘 · 타임라인 점 · 일정 점은 그때 살짝 튀어나온다.
// 선은 data-anchor 요소들의 실제 위치로 계산해 그린다(콘텐츠 뒤, 글자 · 버튼을 피해 지나감).
// 스크롤 규칙: 입력을 가로채거나 화면을 고정하지 않는다. 진행도는 스크롤 위치를 부드럽게(빠르게 내리면 즉시) 따라가고 줄어들지 않는다.
// 한 번 완성되면 위로 올라가도 되감지 않는다. 지나친 구간은 바로 최종 상태. 모션 줄이기 · 스크립트 실패 시에는 처음부터 최종 상태로 보인다.
import { useEffect, useRef } from "react";
import styles from "./story.module.css";

const DONE_KEY = "hihigh-story-done-v2";
const MOBILE = "(max-width: 700px)";
const NS = "http://www.w3.org/2000/svg";
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => 1 - Math.pow(1 - v, 3);

type Seg = {
  d: string;
  y0: number;
  y1: number;
  target: number; // 스크롤이 정한 진행도(줄지 않음)
  shown: number; // 화면에 그린 진행도(target을 부드럽게 따라감)
  el?: SVGPathElement;
  len?: number;
  arrive?: Element | null; // 다 그리면 튀어나올 요소
  track?: boolean;
};
type Box = { cx: number; cy: number; top: number; bottom: number; w: number; h: number };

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
    const stage = { records: settled ? 1 : 0, members: settled ? 1 : 0, shownRecords: settled ? 1 : 0, shownMembers: settled ? 1 : 0 };
    let segs: Seg[] = [];
    let nodes: { el: HTMLElement; f: number }[] = [];
    let dots: { el: HTMLElement; y: number }[] = [];
    let startY = 0;
    let trackY = 0;
    let groupY = 0;
    let startDot: SVGCircleElement | null = null;
    let heads: SVGCircleElement[] = [];
    let started = settled;
    let frame = 0;

    const box = (el: Element | null, origin: DOMRect): Box | null => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const x = r.left - origin.left;
      const y = r.top - origin.top;
      return { cx: x + r.width / 2, cy: y + r.height / 2, top: y, bottom: y + r.height, w: r.width, h: r.height };
    };
    const elems = (name: string) => Array.from(wrap.querySelectorAll(`[data-anchor='${name}']`));
    const f = (v: number) => v.toFixed(1);
    /** 완만한 S자 곡선 */
    const curve = (x0: number, y0: number, x1: number, y1: number, bend = 0.55) => {
      const dy = y1 - y0;
      return `M${f(x0)} ${f(y0)} C${f(x0)} ${f(y0 + dy * bend)} ${f(x1)} ${f(y1 - dy * bend)} ${f(x1)} ${f(y1)}`;
    };
    const line = (x0: number, y0: number, x1: number, y1: number) => `M${f(x0)} ${f(y0)} L${f(x1)} ${f(y1)}`;

    /** 앵커 위치로 선을 다시 만든다(처음, 크기 변경, 상세 펼침 때). 진행도는 같은 순서의 선에 이어 쓴다. */
    const build = () => {
      const origin = wrap.getBoundingClientRect();
      const W = origin.width;
      const H = origin.height;
      const rail = Number.parseFloat(getComputedStyle(wrap).getPropertyValue("--rail")) || 28;
      const mobile = window.matchMedia(MOBILE).matches;
      const at = (name: string) => box(wrap.querySelector(`[data-anchor='${name}']`), origin);
      const start = at("start");
      const split = at("split");
      const merge = at("merge");
      const cum = at("group-cum");
      const cur = at("group-cur");
      const schedule = at("schedule");
      const iconEls = elems("dept-icon");
      const icons = iconEls.map((el) => box(el, origin)!);
      const ends = elems("dept-end").map((el) => box(el, origin)!);
      const nodeEls = elems("node") as HTMLElement[];
      const nodeBoxes = nodeEls.map((el) => box(el, origin)!);
      const dotEls = elems("dot") as HTMLElement[];
      const dotBoxes = dotEls.map((el) => box(el, origin)!);
      if (!start || nodeBoxes.length < 3) return;
      const [n0, n1, n2] = nodeBoxes as [Box, Box, Box];
      const last = dotBoxes.at(-1) ?? schedule;
      const endY = last ? last.cy : H - 20;
      startY = start.cy;
      trackY = n0.cy;
      groupY = (cum ?? cur)?.top ?? trackY + 240;

      const next: Seg[] = [];
      const push = (d: string, y0: number, y1: number, extra: Partial<Seg> = {}) =>
        next.push({ d, y0, y1, target: 0, shown: 0, ...extra });

      if (mobile) {
        // 모바일: 왼쪽 레일 하나(부서 아이콘을 차례로 지나감) + 타임라인 가로선
        let y = start.cy;
        icons.forEach((ic, i) => {
          push(line(rail, y, rail, ic.top), y, ic.top, { arrive: iconEls[i] });
          y = ic.bottom;
        });
        push(line(rail, y, rail, n0.top), y, n0.top, { arrive: nodeEls[0] });
        push(line(rail, n0.bottom, rail, endY), n0.bottom, endY);
      } else {
        const sy = split ? split.top : (icons[0]?.top ?? n0.top) - 240;
        push(line(rail, start.cy, rail, sy), start.cy, sy);
        icons.forEach((ic, i) => push(curve(rail, sy, ic.cx, ic.top - 2, 0.62), sy, ic.top - 2, { arrive: iconEls[i] }));
        const my = merge ? merge.bottom - 24 : n0.top - 120;
        ends.forEach((en) => push(curve(en.cx, en.top, rail, my, 0.6), en.top, my));
        push(line(rail, my, rail, n0.top), my, n0.top, { arrive: nodeEls[0] });
        if (cum && cur) {
          push(curve(n0.cx, n0.bottom, cum.cx, cum.top - 6), n0.bottom, cum.top - 6);
          push(curve(n1.cx, n1.bottom, cum.cx, cum.top - 6), n1.bottom, cum.top - 6);
          push(curve(n2.cx, n2.bottom, cur.cx, cur.top - 6), n2.bottom, cur.top - 6);
          const sy2 = schedule ? schedule.top - 8 : endY;
          push(curve(cum.cx, cum.bottom + 8, rail, sy2), cum.bottom + 8, sy2);
          push(curve(cur.cx, cur.bottom + 8, rail, sy2), cur.bottom + 8, sy2);
          push(line(rail, sy2, rail, endY), sy2, endY);
        }
      }
      next.push({ d: line(n0.cx, n0.cy, n2.cx, n2.cy), y0: n0.cy, y1: n0.cy, target: 0, shown: 0, track: true });

      const old = segs;
      segs = next.map((s, i) => {
        const prev = old[i];
        const t = settled ? 1 : (prev?.target ?? 0);
        return { ...s, target: t, shown: settled ? 1 : (prev?.shown ?? t) };
      });
      nodes = nodeEls.map((el, i) => ({ el, f: (nodeBoxes[i]!.cx - n0.cx) / Math.max(1, n2.cx - n0.cx) }));
      dots = dotEls.map((el, i) => ({ el, y: dotBoxes[i]!.cy }));

      canvas.setAttribute("viewBox", `0 0 ${W.toFixed(0)} ${H.toFixed(0)}`);
      canvas.replaceChildren();
      for (const s of segs) {
        const el = document.createElementNS(NS, "path");
        el.setAttribute("d", s.d);
        el.setAttribute("class", (s.track ? styles.trackPath : styles.path) ?? "");
        canvas.appendChild(el);
        s.el = el;
        s.len = el.getTotalLength();
        el.style.strokeDasharray = `${s.len.toFixed(1)} ${(s.len + 2).toFixed(1)}`;
      }
      startDot = document.createElementNS(NS, "circle");
      startDot.setAttribute("cx", f(rail));
      startDot.setAttribute("cy", f(start.cy));
      startDot.setAttribute("r", "7");
      startDot.setAttribute("class", styles.startDot ?? "");
      canvas.appendChild(startDot);
      heads = Array.from({ length: 3 }, () => {
        const c = document.createElementNS(NS, "circle");
        c.setAttribute("r", "5");
        c.setAttribute("class", styles.head ?? "");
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
        const shown = s.track ? stage.shownRecords : s.shown;
        s.el?.style.setProperty("stroke-dashoffset", (len * (1 - shown)).toFixed(1));
        if (s.arrive) s.arrive.toggleAttribute("data-on", s.arrive.hasAttribute("data-on") || shown >= 0.985);
        // 그리고 있는 선 끝의 빛나는 점
        if (shown > 0.002 && shown < 0.998 && h < heads.length && s.el) {
          const pt = s.el.getPointAtLength(len * shown);
          const c = heads[h++]!;
          c.setAttribute("cx", f(pt.x));
          c.setAttribute("cy", f(pt.y));
          c.setAttribute("data-on", "");
        }
      }
      for (; h < heads.length; h++) heads[h]!.removeAttribute("data-on");
      for (const n of nodes) n.el.toggleAttribute("data-on", n.el.hasAttribute("data-on") || stage.shownRecords >= n.f - 0.002);
      records?.style.setProperty("--p", stage.shownRecords.toFixed(4));
      members?.style.setProperty("--p", stage.shownMembers.toFixed(4));
      for (const c of counters) {
        const which = c.closest("[data-stage]") === members ? stage.shownMembers : stage.shownRecords;
        const from = Number(c.dataset.from ?? 0);
        const to = Number(c.dataset.to);
        const v = Math.round(from + (to - from) * ease(which));
        const text = c.dataset.locale ? v.toLocaleString("ko-KR") : String(v);
        if (c.textContent !== text) c.textContent = text;
      }
    };

    /** 스크롤 위치로 목표 진행도를 정한다(줄지 않음). */
    const measure = () => {
      const vh = window.innerHeight;
      const origin = wrap.getBoundingClientRect();
      const head = vh * 0.62 - origin.top; // 화면 62% 높이까지 선이 따라온다
      if (startY - (vh * 0.86 - origin.top) < 0) started = true;
      for (const s of segs) {
        if (s.track) continue;
        const span = Math.max(1, s.y1 - s.y0);
        s.target = Math.max(s.target, clamp01((head - s.y0) / span));
        // 화면 위로 완전히 지나간 선은 바로 끝까지
        if (s.y1 + origin.top < 0) s.target = 1;
      }
      stage.records = Math.max(stage.records, clamp01((head - trackY + vh * 0.12) / (vh * 0.42)));
      stage.members = Math.max(stage.members, clamp01((head - groupY + vh * 0.02) / (vh * 0.5)));
      if (trackY + origin.top < 0) stage.records = 1;
      if (groupY + origin.top < -vh * 0.3) stage.members = 1;
      for (const d of dots) if (head >= d.y) d.el.setAttribute("data-on", "");

      for (const el of rises) {
        if (el.hasAttribute("data-in")) continue;
        const r = el.getBoundingClientRect();
        if (r.top < vh * 0.9) {
          if (r.bottom < 0) el.setAttribute("data-instant", "");
          el.setAttribute("data-in", "");
        }
      }
    };

    /** 보이는 진행도를 목표로 부드럽게 옮긴다. 차이가 크면(빠른 스크롤) 바로 맞춘다. */
    const approach = (shown: number, target: number) => {
      const gap = target - shown;
      if (gap <= 0.0015) return target;
      if (gap > 0.6) return target - 0.25;
      return shown + gap * 0.14;
    };

    const tick = () => {
      frame = 0;
      measure();
      let moving = false;
      for (const s of segs) {
        if (s.track) continue;
        s.shown = approach(s.shown, s.target);
        if (s.shown !== s.target) moving = true;
      }
      stage.shownRecords = approach(stage.shownRecords, stage.records);
      stage.shownMembers = approach(stage.shownMembers, stage.members);
      if (stage.shownRecords !== stage.records || stage.shownMembers !== stage.members) moving = true;
      paint();
      if (stage.records === 1 && stage.members === 1 && segs.every((s) => s.track || s.target === 1)) {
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
        for (const el of [...elems("dept-icon"), ...elems("node"), ...elems("dot")]) el.setAttribute("data-on", "");
      }
      build();
      measure();
      // 처음 화면에 이미 지나 있는 구간은 바로 최종 상태
      for (const s of segs) if (!s.track) s.shown = s.target;
      stage.shownRecords = stage.records;
      stage.shownMembers = stage.members;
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
