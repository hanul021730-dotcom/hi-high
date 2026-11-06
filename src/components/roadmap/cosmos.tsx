"use client";
// SCR-P05 로드맵 우주 지도 (FN-P12a, 2026-11-06). 활동 시네마처럼 화면 전체를 쓰는 몰입 화면.
// 기수 = 우주 구역 · 월 = 별자리 · 활동 = 별. 배치는 lib/star-map.ts(서버에서 계산해 넘김), 배경은 sky.ts(한 번 그린 타일).
// 카메라: 끌기는 손가락을 그대로 따라가고(놓으면 짧게만 미끄러짐), 휠 · 방향키 · 확대는 목표 자리를 빠르게 따라간다(0.2초 안팎에 안정).
//        이동 범위는 첫 · 마지막 활동 바깥으로 빈 화면이 생기지 않게 화면 크기와 확대율에 맞춰 막는다.
// 글자: 멀리서는 기수 · 월, 가까워지면 주요 활동명, 올리거나 고르면 개별 활동명. 겹치는 글자는 덜 중요한 쪽을 감춘다(멈췄을 때 계산).
// 입장: 같은 탭 처음이면 약 1.5초 "밤하늘이 열리는" 연출, 다시 오면 짧은 페이드. 모션 줄이기는 연출 · 반짝임 없이 바로.
// 페이지 스크롤을 가로채지 않는다(이 화면은 스크롤이 없는 고정 화면이고, 휠은 지도 안에서만 쓴다).
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { compareByMonth, formatRoadmapRange, type RoadmapItem, type RoadmapKind } from "@/lib/schemas/roadmap";
import { hash01, MAP, type PlacedStar, type StarInput, type StarMap } from "@/lib/star-map";
import styles from "./cosmos.module.css";
import { farStars, galaxyBand, nearStars, readPalette } from "./sky";

export type CosmosStar = StarInput & {
  summary: string;
  photoId: string | null;
  archiveHref: string | null;
  applyHref?: string | null;
};

type Cam = { x: number; y: number; s: number };
type Flight = { from: Cam; to: Cam; t0: number; ms: number };
const SEEN_KEY = "hihigh-cosmos-seen";
const FOLLOW = 18; // 휠 · 키 목표를 따라가는 빠르기(클수록 빨리 멈춤)
const FRICTION = 11; // 끌기를 놓은 뒤 미끄러짐이 줄어드는 빠르기
const UI_TOP = 72; // 위 · 아래 조작 줄을 뺀 실제로 보이는 높이
const UI_BOTTOM = 96;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const yearMonth = (ym: string) => `${ym.slice(0, 4)}.${ym.slice(5, 7)}`;
const fullDate = (s: { start: string; end: string | null }) => `${s.start.slice(0, 4)}. ${formatRoadmapRange(s.start, s.end)}`;

export function RoadmapCosmos({ map, scheduleFailed }: { map: StarMap<CosmosStar>; scheduleFailed: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const far = useRef<HTMLDivElement>(null);
  const band = useRef<HTMLDivElement>(null);
  const near = useRef<HTMLDivElement>(null);
  const cam = useRef<Cam>({ x: 0, y: 0, s: 1 });
  const goal = useRef<Cam>({ x: 0, y: 0, s: 1 });
  const vel = useRef({ x: 0, y: 0 });
  const flight = useRef<Flight | null>(null);
  const frame = useRef(0);
  const last = useRef(0);
  const labelTimer = useRef(0);
  const before = useRef<Cam | null>(null); // 카드를 열기 전 자리(닫으면 돌아감)
  const dragged = useRef(false);
  const starButtons = useRef(new Map<string, HTMLButtonElement>());

  const [selected, setSelected] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [listMode, setListMode] = useState<"term" | "month">("term");
  const [activeTerm, setActiveTerm] = useState<number | null>(map.zones[map.zones.length - 1]?.term ?? null);

  const starById = useMemo(() => new Map(map.stars.map((s) => [s.id, s])), [map.stars]);
  const current = selected ? starById.get(selected) : undefined;

  // 활동이 있는 범위(+여백, 기수 · 월 이름 포함). 이 바깥으로는 빈 화면이 생기지 않게 막는다
  const box = useMemo(() => {
    if (map.stars.length === 0) return { x0: 0, x1: map.width, y0: 0, y1: map.height };
    const xs = map.stars.map((s) => s.x);
    const ys = [...map.stars.map((s) => s.y), ...map.zones.map((z) => z.labelY), ...map.clusters.map((c) => c.labelY)];
    return { x0: Math.min(...xs) - 160, x1: Math.max(...xs) + 160, y0: Math.min(...ys) - 120, y1: Math.max(...map.stars.map((s) => s.y)) + 110 };
  }, [map]);

  /* ── 카메라 ── */
  const limits = useCallback(() => {
    const el = root.current;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const w = el?.clientWidth ?? 1;
    const h = (el?.clientHeight ?? 1) - UI_TOP - UI_BOTTOM;
    // 가장 멀리: 위아래 전체가 한 화면에 들어오는 정도(그보다 멀어지면 빈 우주만 늘어남)
    const fit = Math.min(h / (box.y1 - box.y0), w / (box.x1 - box.x0));
    const min = Math.max(coarse ? 0.38 : 0.26, Math.min(fit, 0.6));
    return { min, max: 2.2 };
  }, [box]);
  /** 화면 크기 · 확대율에 맞춘 이동 범위 */
  const bound = useCallback(
    (c: Cam): Cam => {
      const el = root.current;
      if (!el) return c;
      const { min, max } = limits();
      const s = clamp(c.s, min, max);
      const w = el.clientWidth;
      const top = UI_TOP;
      const h = el.clientHeight - UI_TOP - UI_BOTTOM;
      if (s !== c.s) {
        // 배율이 막히면 보던 가운데를 그대로 두고 배율만 맞춘다
        const wx = (w / 2 - c.x) / c.s;
        const wy = (top + h / 2 - c.y) / c.s;
        c = { x: w / 2 - wx * s, y: top + h / 2 - wy * s, s };
      }
      const cw = (box.x1 - box.x0) * s;
      const ch = (box.y1 - box.y0) * s;
      const x = cw <= w ? w / 2 - ((box.x0 + box.x1) / 2) * s : clamp(c.x, w - box.x1 * s, -box.x0 * s);
      const y = ch <= h ? top + h / 2 - ((box.y0 + box.y1) / 2) * s : clamp(c.y, top + h - box.y1 * s, top - box.y0 * s);
      return { x, y, s };
    },
    [box, limits],
  );
  const lod = useRef("");
  const paint = useCallback(() => {
    const el = root.current;
    if (!el) return;
    const { x, y, s } = cam.current;
    if (world.current) world.current.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${s.toFixed(4)})`;
    el.style.setProperty("--s", s.toFixed(4));
    // 시차: 먼 별은 아주 조금, 은하 띠는 조금, 가까운 별은 조금 더. 은하 띠는 활동 흐름과 같은 높이에 머문다
    if (far.current) far.current.style.backgroundPosition = `${(x * 0.03).toFixed(1)}px ${(y * 0.03).toFixed(1)}px`;
    if (near.current) near.current.style.backgroundPosition = `${(x * 0.2).toFixed(1)}px ${(y * 0.2).toFixed(1)}px`;
    if (band.current) {
      const bandY = y + (MAP.height / 2) * s; // 지도 가운데 높이
      band.current.style.transform = `translate3d(0, ${(bandY - el.clientHeight / 2).toFixed(1)}px, 0)`;
      band.current.style.backgroundPosition = `${(x * 0.12).toFixed(1)}px center`;
    }
    const level = s < 0.5 ? "far" : s < 1.05 ? "mid" : "near";
    if (level !== lod.current) {
      lod.current = level;
      el.dataset.lod = level;
    }
  }, []);
  const settleLabels = useRef<() => void>(() => {});
  const onRest = useCallback(() => {
    window.clearTimeout(labelTimer.current);
    labelTimer.current = window.setTimeout(() => settleLabels.current(), 90);
    // 지금 화면 가운데가 어느 기수 구역인지
    const el = root.current;
    if (!el) return;
    const cx = (el.clientWidth / 2 - cam.current.x) / cam.current.s;
    let best: number | null = null;
    let bestD = Infinity;
    for (const z of map.zones) {
      const d = cx < z.x0 ? z.x0 - cx : cx > z.x1 ? cx - z.x1 : 0;
      if (d < bestD) {
        bestD = d;
        best = z.term;
      }
    }
    setActiveTerm((t) => (t === best ? t : best));
  }, [map.zones]);

  // 프레임 함수는 ref로 부른다(자기 자신을 다음 프레임에 다시 부르기 위해)
  const tickRef = useRef<(now: number) => void>(() => {});
  const step = useCallback((now: number) => tickRef.current(now), []);
  /** 한 프레임: 비행(기수 이동 · 카드) → 미끄러짐(끌기를 놓은 뒤) → 목표 따라가기(휠 · 키 · 확대) */
  const tick = useCallback(
    (now: number) => {
      frame.current = 0;
      const dt = last.current ? Math.min(0.05, (now - last.current) / 1000) : 1 / 60;
      last.current = now;
      let moving = false;
      const f = flight.current;
      if (f) {
        const t = Math.min(1, (now - f.t0) / f.ms);
        const k = easeOut(t);
        cam.current = { x: f.from.x + (f.to.x - f.from.x) * k, y: f.from.y + (f.to.y - f.from.y) * k, s: f.from.s + (f.to.s - f.from.s) * k };
        goal.current = { ...cam.current };
        if (t >= 1) flight.current = null;
        else moving = true;
      } else {
        const v = vel.current;
        if (Math.abs(v.x) + Math.abs(v.y) > 20) {
          goal.current = bound({ ...goal.current, x: goal.current.x + v.x * dt, y: goal.current.y + v.y * dt });
          const decay = Math.exp(-FRICTION * dt);
          v.x *= decay;
          v.y *= decay;
          moving = true;
        } else {
          v.x = v.y = 0;
        }
        const g = goal.current;
        const c = cam.current;
        const a = 1 - Math.exp(-FOLLOW * dt);
        const next = { x: c.x + (g.x - c.x) * a, y: c.y + (g.y - c.y) * a, s: c.s + (g.s - c.s) * a };
        if (Math.abs(g.x - next.x) < 0.3 && Math.abs(g.y - next.y) < 0.3 && Math.abs(g.s - next.s) < 0.0005) cam.current = { ...g };
        else {
          cam.current = next;
          moving = true;
        }
      }
      paint();
      if (moving) frame.current = requestAnimationFrame(step);
      else {
        last.current = 0;
        onRest();
      }
    },
    [bound, onRest, paint, step],
  );
  useEffect(() => {
    tickRef.current = tick;
  }, [tick]);
  const kick = useCallback(() => {
    if (!frame.current) frame.current = requestAnimationFrame(step);
  }, [step]);
  /** 목표 자리로(휠 · 키 · 확대 · 끌기): 즉시 범위를 지키고 부드럽게 따라간다 */
  const aim = useCallback(
    (next: Cam, immediate = false) => {
      flight.current = null;
      goal.current = bound(next);
      if (immediate || reducedMotion()) {
        cam.current = { ...goal.current };
        paint();
        onRest();
        return;
      }
      kick();
    },
    [bound, kick, onRest, paint],
  );
  /** 멀리 이동(기수 · 카드): 거리에 맞춘 짧은 시간, 끝에서 부드럽게 멈춤 */
  const flyTo = useCallback(
    (target: Cam) => {
      const to = bound(target);
      vel.current = { x: 0, y: 0 };
      if (reducedMotion()) {
        aim(to, true);
        return;
      }
      const from = { ...cam.current };
      const dist = Math.hypot(to.x - from.x, to.y - from.y) + Math.abs(Math.log(to.s / from.s)) * 400;
      flight.current = { from, to, t0: performance.now(), ms: clamp(280 + dist * 0.22, 320, 720) };
      kick();
    },
    [aim, bound, kick],
  );
  const centerOn = useCallback((wx: number, wy: number, s: number, fx = 0.5, fy = 0.5): Cam => {
    const el = root.current!;
    const h = el.clientHeight - UI_TOP - UI_BOTTOM;
    return { x: el.clientWidth * fx - wx * s, y: UI_TOP + h * fy - wy * s, s };
  }, []);
  /** (px, py) 화면 점을 고정한 채 확대 · 축소 */
  const zoomAt = useCallback(
    (px: number, py: number, factor: number, immediate = false) => {
      const { min, max } = limits();
      const g = flight.current ? cam.current : goal.current;
      const s = clamp(g.s * factor, min, max);
      aim({ x: px - (px - g.x) * (s / g.s), y: py - (py - g.y) * (s / g.s), s }, immediate);
    },
    [aim, limits],
  );

  /* ── 겹치는 글자 감추기(멈췄을 때): 기수 > 월 > 주요 활동명 순으로 남긴다 ── */
  useEffect(() => {
    settleLabels.current = () => {
      const el = root.current;
      if (!el) return;
      const level = el.dataset.lod;
      const groups = [
        Array.from(el.querySelectorAll<HTMLElement>("[data-label=zone]")),
        Array.from(el.querySelectorAll<HTMLElement>("[data-label=month]")),
        level === "far" ? [] : Array.from(el.querySelectorAll<HTMLElement>("[data-label=major]")),
      ];
      const view = el.getBoundingClientRect();
      // 위 · 아래 조작 줄 자리도 피한다
      const kept: DOMRect[] = Array.from(el.querySelectorAll<HTMLElement>("[data-bar] > *")).map((n) => n.getBoundingClientRect());
      const hits = (r: DOMRect) => kept.some((k) => r.left < k.right + 6 && r.right > k.left - 6 && r.top < k.bottom + 4 && r.bottom > k.top - 4);
      for (const group of groups) {
        for (const label of group) {
          label.removeAttribute("data-clash");
          const r = label.getBoundingClientRect();
          if (r.right < view.left || r.left > view.right || r.bottom < view.top || r.top > view.bottom) continue;
          if (hits(r)) label.setAttribute("data-clash", "");
          else kept.push(r);
        }
      }
    };
  });

  /* ── 처음: 배경 그림 · 시작 자리(가장 최근 기수) · 입장 연출 종류 · 스크롤 잠금 ── */
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    try {
      // 같은 탭 두 번째부터는 짧은 페이드만(속성을 직접 바꾼다: 첫 그림 전에 정해지도록)
      if (window.sessionStorage.getItem(SEEN_KEY)) el.dataset.intro = "short";
      else window.sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* 저장 못 하면 늘 전체 연출 */
    }
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    // 뒤에 가려진 사이트 메뉴 · 푸터로 키보드 초점이 가지 않게
    const hidden = Array.from(document.querySelectorAll<HTMLElement>("header.gnav, .site-footer, footer"));
    hidden.forEach((node) => (node.inert = true));
    // 배경 타일(한 번만 그림). 실패해도 그라데이션 배경은 남는다
    try {
      const p = readPalette(el);
      if (far.current) far.current.style.backgroundImage = `url(${farStars(p)})`;
      if (band.current) band.current.style.backgroundImage = `url(${galaxyBand(p)})`;
      if (near.current) near.current.style.backgroundImage = `url(${nearStars(p)})`;
    } catch (error) {
      console.warn("cosmos sky failed", error);
    }
    // 시작 자리: 가장 최근 기수가 보이고, 넓은 화면에서는 그 앞 기수의 끝도 조금 보이게(한 우주로 이어져 보이도록)
    const w = el.clientWidth;
    const h = el.clientHeight - UI_TOP - UI_BOTTOM;
    const { min } = limits();
    const s = clamp(Math.min(h / (box.y1 - box.y0), w / 2600) * 1.15, min, 1);
    const zone = map.zones[map.zones.length - 1];
    const cx = !zone ? map.width / 2 : w < 760 ? zone.cx : zone.x1 + 80 - w / 2 / s;
    aim(centerOn(cx, (box.y0 + box.y1) / 2, s), true);
    el.setAttribute("data-ready", "");
    const onResize = () => aim(goal.current, true);
    window.addEventListener("resize", onResize);
    return () => {
      html.style.overflow = prev;
      hidden.forEach((node) => (node.inert = false));
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(frame.current);
      window.clearTimeout(labelTimer.current);
    };
    // 처음 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── 끌기(손가락을 그대로 따라감) · 두 손가락 확대 · 휠 ── */
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const pointers = new Map<number, { x: number; y: number }>();
    let samples: { x: number; y: number; t: number }[] = [];
    let pinch = { dist: 0, s: 1 };
    let moved = 0;
    const onDown = (e: PointerEvent) => {
      if ((e.target as Element).closest("[data-ui]")) return; // 카드 · 목록 · 버튼 줄은 지도 조작이 아님
      flight.current = null;
      vel.current = { x: 0, y: 0 };
      goal.current = { ...cam.current }; // 잡는 순간 그 자리에 멈춤
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved = 0;
      dragged.current = false;
      samples = [{ x: e.clientX, y: e.clientY, t: performance.now() }];
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = { dist: Math.hypot(a!.x - b!.x, a!.y - b!.y), s: cam.current.s };
      }
    };
    const onMove = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (pointers.size === 1) {
        moved += Math.abs(dx) + Math.abs(dy);
        if (moved > 6 && !dragged.current) {
          dragged.current = true;
          el.setPointerCapture?.(e.pointerId);
        }
        if (!dragged.current) return;
        const now = performance.now();
        samples.push({ x: e.clientX, y: e.clientY, t: now });
        samples = samples.filter((s) => now - s.t < 90);
        aim({ ...goal.current, x: goal.current.x + dx, y: goal.current.y + dy }, true);
      } else if (pointers.size === 2) {
        dragged.current = true;
        const [a, b] = [...pointers.values()];
        const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
        const rect = el.getBoundingClientRect();
        const mx = (a!.x + b!.x) / 2 - rect.left;
        const my = (a!.y + b!.y) / 2 - rect.top;
        if (pinch.dist > 0) zoomAt(mx, my, (pinch.s * (dist / pinch.dist)) / goal.current.s, true);
      }
    };
    const onUp = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.delete(e.pointerId);
      if (pointers.size === 0 && dragged.current && !reducedMotion()) {
        // 놓기 직전 0.09초 동안 움직였을 때만 짧게 미끄러진다(멈췄다 놓으면 그 자리)
        const now = performance.now();
        const recent = samples.filter((s) => now - s.t < 90);
        if (recent.length >= 2) {
          const a = recent[0]!;
          const b = recent[recent.length - 1]!;
          const dt = Math.max(16, b.t - a.t) / 1000;
          const cap = 2200;
          vel.current = { x: clamp((b.x - a.x) / dt, -cap, cap), y: clamp((b.y - a.y) / dt, -cap, cap) };
          kick();
        }
      }
      if (pointers.size < 2) pinch = { dist: 0, s: cam.current.s };
      if (pointers.size === 0) onRest();
    };
    const onWheel = (e: WheelEvent) => {
      if ((e.target as Element).closest("[data-ui]")) return; // 목록 · 카드 안 스크롤은 그대로
      e.preventDefault();
      vel.current = { x: 0, y: 0 };
      const rect = el.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) {
        zoomAt(e.clientX - rect.left, e.clientY - rect.top, Math.exp(clamp(-e.deltaY, -60, 60) * 0.008));
        return;
      }
      const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? el.clientWidth * 0.8 : 1;
      // 휠 한 칸이 너무 멀리 가지 않게 한 번에 최대 화면의 1/3
      const cap = el.clientWidth / 3;
      const horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY);
      const dx = clamp((horizontal ? e.deltaX : e.shiftKey ? 0 : e.deltaY) * unit, -cap, cap);
      const dy = clamp((e.shiftKey ? e.deltaY : horizontal ? e.deltaY : 0) * unit, -cap, cap);
      const base = flight.current ? cam.current : goal.current;
      aim({ ...base, x: base.x - dx, y: base.y - dy });
    };
    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      el.removeEventListener("wheel", onWheel);
    };
  }, [aim, kick, onRest, zoomAt]);

  /* ── 별 열기 · 닫기 ── */
  const open = useCallback(
    (star: PlacedStar<CosmosStar>) => {
      const el = root.current;
      if (!el) return;
      if (!selected) before.current = { ...goal.current };
      setSelected(star.id);
      const narrow = el.clientWidth < 760;
      const { max } = limits();
      const s = clamp(Math.max(cam.current.s * 1.15, narrow ? 0.85 : 0.8), 0, max);
      // 카드가 가리지 않게: 넓은 화면은 별을 왼쪽, 좁은 화면은 위쪽에
      flyTo(centerOn(star.x, star.y, s, narrow ? 0.5 : 0.38, narrow ? 0.28 : 0.5));
    },
    [centerOn, flyTo, limits, selected],
  );
  const close = useCallback(() => {
    const id = selected;
    setSelected(null);
    if (before.current) flyTo(before.current);
    before.current = null;
    if (id) starButtons.current.get(id)?.focus({ preventScroll: true });
  }, [flyTo, selected]);

  /* ── 키보드 ── */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (listOpen) setListOpen(false);
        else if (selected) close();
        return;
      }
      const tag = (e.target as Element | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      const el = root.current;
      if (!el) return;
      const step = 140;
      const g = goal.current;
      if (e.key === "ArrowLeft") aim({ ...g, x: g.x + step });
      else if (e.key === "ArrowRight") aim({ ...g, x: g.x - step });
      else if (e.key === "ArrowUp") aim({ ...g, y: g.y + step });
      else if (e.key === "ArrowDown") aim({ ...g, y: g.y - step });
      else if (e.key === "+" || e.key === "=") zoomAt(el.clientWidth / 2, el.clientHeight / 2, 1.25);
      else if (e.key === "-") zoomAt(el.clientWidth / 2, el.clientHeight / 2, 1 / 1.25);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [aim, close, listOpen, selected, zoomAt]);

  /** 키보드로 별에 들어가면 화면 밖일 때만 보이게 옮긴다 */
  const reveal = (star: PlacedStar<CosmosStar>) => {
    const el = root.current;
    if (!el) return;
    const c = cam.current;
    const sx = star.x * c.s + c.x;
    const sy = star.y * c.s + c.y;
    if (sx < 60 || sx > el.clientWidth - 60 || sy < UI_TOP + 30 || sy > el.clientHeight - UI_BOTTOM - 30) flyTo(centerOn(star.x, star.y, c.s));
  };

  const goTerm = (term: number) => {
    const z = map.zones.find((zz) => zz.term === term);
    const el = root.current;
    if (!z || !el) return;
    const h = el.clientHeight - UI_TOP - UI_BOTTOM;
    const s = Math.min((el.clientWidth * 0.92) / (z.x1 - z.x0), h / (z.y1 - z.y0 + 120), 1);
    flyTo(centerOn(z.cx, (z.y0 + z.y1) / 2, s));
  };
  const zoomBy = (factor: number) => {
    const el = root.current;
    if (el) zoomAt(el.clientWidth / 2, UI_TOP + (el.clientHeight - UI_TOP - UI_BOTTOM) / 2, factor);
  };

  /* ── 목록 보기 ── */
  const terms = useMemo(() => {
    const out: { term: number; months: { month: string; stars: PlacedStar<CosmosStar>[] }[] }[] = [];
    for (const z of map.zones) {
      const own = map.stars.filter((s) => s.term === z.term);
      const months = [...new Set(own.map((s) => s.month))].map((month) => ({ month, stars: own.filter((s) => s.month === month) }));
      out.push({ term: z.term, months });
    }
    return out;
  }, [map.stars, map.zones]);
  const byMonth = useMemo(
    () =>
      compareByMonth(
        map.stars.map<RoadmapItem>((s) => ({ id: s.id, term: s.term, start: s.start, end: s.end, title: s.title, kind: s.kind as RoadmapKind })),
      ),
    [map.stars],
  );

  const lineFor = (id: string) => starById.get(id);
  const empty = map.stars.length === 0;

  return (
    <div
      ref={root}
      className={styles.cosmos}
      data-intro="full"
      data-card={current ? "" : undefined}
      role="region"
      aria-label="하이하이 로드맵 우주 지도. 끌거나 방향키로 이동하고, 별을 누르면 활동 카드가 열려요."
      onClick={(e) => {
        // 빈 우주를 누르면(끌지 않았을 때) 카드를 닫는다
        if (dragged.current || !selected) return;
        if ((e.target as Element).closest("[data-star], [data-ui]")) return;
        close();
      }}
    >
      {/* 배경: 먼 별 → 은하 띠 성운 → 가까운 별(시차가 서로 다름) */}
      <div className={styles.sky} aria-hidden>
        <div ref={far} className={styles.far} />
        <div className={styles.bandWrap}>
          <div ref={band} className={styles.band} />
        </div>
        <div ref={near} className={styles.near} />
      </div>

      {/* 위: 나가기 · 캘린더 · 목록 */}
      <div className={styles.top} data-ui data-bar>
        <Link href="/" className={styles.exit}>
          로드맵 나가기
        </Link>
        <p className={styles.brand}>HI-HIGH ROADMAP</p>
        <div className={styles.topActions}>
          <Link href="/schedule" className={styles.textButton}>
            캘린더
          </Link>
          <button type="button" className={styles.textButton} aria-expanded={listOpen} aria-controls="cosmos-list" onClick={() => setListOpen((v) => !v)}>
            목록
          </button>
        </div>
      </div>

      <div ref={world} className={styles.world} style={{ width: map.width, height: map.height }}>
        {map.zones.map((z) => (
          <div key={z.term} className={styles.zone} aria-hidden style={{ left: z.x0, top: z.y0, width: z.x1 - z.x0, height: z.y1 - z.y0 }} />
        ))}
        {map.zones.map((z) => (
          <span key={`l${z.term}`} className={styles.zoneLabel} data-label="zone" aria-hidden style={{ left: z.labelX, top: z.labelY }}>
            {z.term}기
          </span>
        ))}
        {map.clusters.map((c) => (
          <span key={c.key} className={styles.monthLabel} data-label="month" aria-hidden style={{ left: c.labelX, top: c.labelY }}>
            {yearMonth(c.month)}
          </span>
        ))}
        <svg className={styles.lines} width={map.width} height={map.height} aria-hidden>
          {map.lines.map((l) => {
            const a = lineFor(l.from);
            const b = lineFor(l.to);
            if (!a || !b) return null;
            return <line key={`${l.from}-${l.to}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} vectorEffect="non-scaling-stroke" />;
          })}
        </svg>
        {map.stars.map((s) => (
          <button
            key={s.id}
            ref={(el) => {
              if (el) starButtons.current.set(s.id, el);
              else starButtons.current.delete(s.id);
            }}
            type="button"
            data-star
            className={styles.star}
            data-major={s.major || undefined}
            data-status={s.status}
            data-selected={selected === s.id || undefined}
            aria-label={`${s.title}, ${fullDate(s)}, ${s.kind}, ${s.status === "upcoming" ? "예정 활동" : "지난 활동"}`}
            aria-haspopup="dialog"
            style={
              {
                left: s.x,
                top: s.y,
                "--k": `${Math.min(s.order * 45, 650)}ms`,
                "--tw": `${(4 + hash01(s.id, 5) * 5).toFixed(2)}s`,
                "--td": `${(-hash01(s.id, 6) * 9).toFixed(2)}s`,
              } as React.CSSProperties
            }
            onFocus={() => reveal(s)}
            onClick={(e) => {
              e.stopPropagation();
              if (dragged.current) return;
              if (selected === s.id) close();
              else open(s);
            }}
          >
            <i className={styles.halo} aria-hidden />
            {s.major && <i className={styles.flare} aria-hidden />}
            <i className={styles.dot} aria-hidden />
            <span className={styles.name} data-label={s.major ? "major" : undefined}>
              {s.title}
            </span>
          </button>
        ))}
      </div>

      {/* 아래: 기수로 이동 · 확대 */}
      <div className={styles.bottom} data-ui data-bar>
        <nav className={styles.terms} aria-label="기수로 이동">
          {map.zones.map((z) => (
            <button key={z.term} type="button" aria-current={activeTerm === z.term ? "true" : undefined} onClick={() => goTerm(z.term)}>
              {z.term}기
            </button>
          ))}
        </nav>
        <div className={styles.zoom}>
          <button type="button" onClick={() => zoomBy(1 / 1.3)}>
            축소
          </button>
          <button type="button" onClick={() => zoomBy(1.3)}>
            확대
          </button>
        </div>
        {scheduleFailed && <p className={styles.note}>예정 일정을 불러오지 못했어요. 지난 기록만 보여요.</p>}
      </div>

      {empty && (
        <div className={styles.empty} data-ui>
          <p>아직 별이 된 활동이 없어요.</p>
          <Link href="/schedule">캘린더에서 일정 보기</Link>
        </div>
      )}

      {/* 별 카드 */}
      {current && (
        <article className={styles.card} role="dialog" aria-modal="false" aria-labelledby="cosmos-card-title" data-ui key={current.id}>
          {current.photoId && (
            // eslint-disable-next-line @next/next/no-img-element -- 드라이브 사진은 /api/img 경로로만(규칙 11), 작은 카드 한 장이라 next/image 최적화 불필요
            <img className={styles.photo} src={`/api/img/${current.photoId}?w=640`} alt={`${current.title} 활동 사진`} loading="lazy" />
          )}
          <div className={styles.cardBody}>
            <p className={styles.meta}>
              <span>{current.term}기</span>
              <span>{current.kind}</span>
              <span className={styles.state} data-status={current.status}>
                {current.status === "upcoming" ? "예정 활동" : "지난 활동"}
              </span>
            </p>
            <h2 id="cosmos-card-title" className={styles.cardTitle}>
              {current.title}
            </h2>
            <p className={styles.date}>{fullDate(current)}</p>
            {current.summary &&
              current.summary
                .split(/\n{2,}/)
                .filter(Boolean)
                .map((para, i) => (
                  <p key={i} className={styles.summary}>
                    {para}
                  </p>
                ))}
            <div className={styles.cardActions}>
              {current.archiveHref && <Link href={current.archiveHref}>아카이브에서 보기</Link>}
              {current.status === "upcoming" && current.applyHref && (
                <a href={current.applyHref} target="_blank" rel="noopener noreferrer">
                  신청 사이트에서 보기
                </a>
              )}
              <button type="button" className={styles.close} onClick={close} autoFocus>
                닫기
              </button>
            </div>
          </div>
        </article>
      )}

      {/* 목록 보기 */}
      <aside id="cosmos-list" className={styles.list} data-ui data-open={listOpen || undefined} aria-label="활동 목록" inert={!listOpen}>
        <div className={styles.listHead}>
          <div className={styles.listTabs} role="tablist">
            <button type="button" role="tab" aria-selected={listMode === "term"} onClick={() => setListMode("term")}>
              기수별
            </button>
            <button type="button" role="tab" aria-selected={listMode === "month"} onClick={() => setListMode("month")}>
              같은 달 비교
            </button>
          </div>
          <button type="button" className={styles.textButton} onClick={() => setListOpen(false)}>
            닫기
          </button>
        </div>
        {listMode === "term" ? (
          terms
            .slice()
            .reverse()
            .map((t) => (
              <section key={t.term} className={styles.listTerm}>
                <h3>{t.term}기</h3>
                {t.months.map((m) => (
                  <div key={m.month} className={styles.listMonth}>
                    <h4>{yearMonth(m.month)}</h4>
                    <ul>
                      {m.stars.map((s) => (
                        <li key={s.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setListOpen(false);
                              open(s);
                            }}
                          >
                            <span className={styles.listDate}>{formatRoadmapRange(s.start, s.end)}</span>
                            <span className={styles.listTitle} data-major={s.major || undefined}>
                              {s.title}
                            </span>
                            <span className={styles.listKind}>
                              {s.kind}
                              {s.status === "upcoming" ? " · 예정" : ""}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </section>
            ))
        ) : (
          <div className={styles.compare}>
            {byMonth.map((m) => (
              <section key={m.month} className={styles.listTerm}>
                <h3>{m.month}월</h3>
                {m.terms.map((t) => (
                  <p key={t.term} className={styles.compareRow}>
                    <b>{t.term}기</b>
                    <span>
                      {t.key.map((k) => k.title).join(" · ") || "주요 일정 없음"}
                      {(t.volunteer > 0 || t.bucket > 0) && ` · 봉사 ${t.volunteer} · 버킷 ${t.bucket}`}
                    </span>
                  </p>
                ))}
              </section>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}
