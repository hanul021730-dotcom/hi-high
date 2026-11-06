"use client";
// SCR-P05 로드맵 (FN-P12, FN-P12a, 2026-11-07 리디자인): '하이하이의 1년' 요약 → (버튼을 눌렀을 때만) 전체 활동 기록.
// 전체 기록 단계: 입체 연결망(기수마다 연결망 하나, 대표 점) → 기수 타임라인(월 선택) → 한 달(활동 이름 · 날짜).
//   - 요약 타임라인의 점들이 앞뒤 깊이를 가지며 퍼져 하나의 큰 구형 연결망이 된다(약 0.9초). 나오면 보던 요약 자리 그대로.
//   - 연결망은 천천히 회전, 끌면 각도, 대표 점에 올리면(키보드 초점 · 휴대폰 첫 탭) 회전이 잦아들고 그 연결망이 또렷 + 바깥 여백에 기수명.
//   - 기수 선택: 그 무리가 앞으로 돌아오며 다가가고, 점과 선이 타임라인으로 재배치된다. 월을 고르면 그 구간이 넓어지며 활동 이름 · 날짜.
//   - 한 달 화면: 스크롤 · 스와이프 · 방향키로 한 달씩. 활동 이름에 올리면(휴대폰은 탭) 미리보기, 카메라는 그대로.
//   - 돌아가기는 한 단계씩 짧게: 한 달 → 기수 → 연결망 → 요약. 연결망 각도 · 기수 · 달은 유지.
// 글자는 모두 화면 정면 DOM. 연결망은 캔버스 2D(network-scene.ts, 버튼이 보일 때 미리 불러옴).
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { toParagraphs } from "@/lib/format";
import { compareByMonth, formatRoadmapRange, type RoadmapItem, type RoadmapKind } from "@/lib/schemas/roadmap";
import type { Semester } from "@/lib/semester";
import type { DotStart, NetworkScene } from "./network-scene";
import styles from "./roadmap-record.module.css";
import { YearSummary } from "./year-summary";

export type RecordItem = {
  id: string;
  term: number;
  start: string;
  end: string | null;
  title: string;
  /** 짧은 표시명(원래 이름 title은 미리보기 · 목록에) */
  short: string;
  kind: RoadmapKind;
  major: boolean;
  status: "past" | "upcoming";
  summary: string;
  photoId: string | null;
  archiveHref: string | null;
  applyHref?: string | null;
};
type Stage = "closed" | "forming" | "sphere" | "unfolding" | "term" | "month";
type MonthSlot = { key: string; ym: string; index: number; items: RecordItem[] };
type TermModel = { term: number; months: MonthSlot[]; count: number };

const NARROW = 760;
const FORM_MS = 900;
const UNFOLD_MS = 900;
const MONTH_MS = 650;
const STEP_MS = 460;
const BACK_MS = 380;

const yearMonth = (ym: string) => `${ym.slice(0, 4)}.${ym.slice(5, 7)}`;
const spokenMonth = (ym: string) => `${ym.slice(0, 4)}년 ${Number(ym.slice(5, 7))}월`;
const fullDate = (s: { start: string; end: string | null }) => `${s.start.slice(0, 4)}. ${formatRoadmapRange(s.start, s.end)}`;
const isMouse = (e: { pointerType: string }) => e.pointerType === "mouse" || e.pointerType === "pen";
const addMonth = (ym: string, n: number) => {
  const y = Number(ym.slice(0, 4));
  const m = Number(ym.slice(5, 7)) - 1 + n;
  return `${y + Math.floor(m / 12)}-${String((((m % 12) + 12) % 12) + 1).padStart(2, "0")}`;
};
const daysIn = (ym: string) => new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate();

/** 기수 하나: 첫 달 ~ 끝 달을 같은 간격으로(빈 달도 길에는 있음), 활동이 있는 달만 고를 수 있다 */
function termModels(items: RecordItem[]): TermModel[] {
  const terms = [...new Set(items.map((i) => i.term))].sort((a, b) => a - b);
  return terms.map((term) => {
    const own = items.filter((i) => i.term === term).sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id));
    const first = own[0]!.start.slice(0, 7);
    const last = own.at(-1)!.start.slice(0, 7);
    const all: string[] = [];
    for (let ym = first; ym <= last; ym = addMonth(ym, 1)) all.push(ym);
    const months = all
      .map((ym, index) => ({ key: `${term}:${ym}`, ym, index, items: own.filter((i) => i.start.startsWith(ym)) }))
      .filter((m) => m.items.length > 0);
    return { term, months, count: all.length };
  });
}
const spanOf = (t: TermModel, m: MonthSlot): [number, number] => [m.index / t.count, (m.index + 1) / t.count];
const uOf = (t: TermModel, m: MonthSlot, it: RecordItem) => (m.index + (Number(it.start.slice(8, 10)) - 0.5) / daysIn(m.ym)) / t.count;

export function RoadmapRecord({ items, semesters, scheduleFailed }: { items: RecordItem[]; semesters: Semester[]; scheduleFailed: boolean }) {
  const terms = useMemo(() => termModels(items), [items]);
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const [stage, setStage] = useState<Stage>("closed");
  const [termIdx, setTermIdx] = useState<number | null>(null);
  const [monthIdx, setMonthIdx] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const [card, setCard] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const [announce, setAnnounce] = useState("");

  const summary = useRef<HTMLElement>(null);
  const enterBtn = useRef<HTMLButtonElement | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<NetworkScene | null>(null);
  const stageRef = useRef<Stage>("closed");
  const hoverRef = useRef<number | null>(null);
  const callout = useRef<HTMLButtonElement>(null);
  /** 올린(초점 · 탭한) 기수: 회전이 잦아들고 그 연결망이 또렷, 바깥 여백에 이름 */
  const hoverTo = useCallback((i: number | null) => {
    if (hoverRef.current === i) return;
    hoverRef.current = i;
    setHover(i);
    sceneRef.current?.setHover(i);
  }, []);
  const termRef = useRef<number | null>(null);
  const monthRef = useRef(0);
  const termEls = useRef(new Map<number, HTMLButtonElement>());
  const monthEls = useRef(new Map<string, HTMLButtonElement>());
  const itemEls = useRef(new Map<string, HTMLButtonElement>());
  /** 한 달 화면 이름 배치: 활동 id → 리본 위 지점에서 얼마나 떨어질지(px) */
  const offsets = useRef(new Map<string, { dx: number; dy: number; side: "up" | "down" | "right" }>());
  const reduced = useRef(false);
  const kbd = useRef(false); // 마지막 입력이 키보드였는지(초점 표시 · 회전 멈춤 판단)
  const busy = useRef(false); // 전환 중(겹쳐 쌓이지 않게)
  const wheel = useRef({ lock: false, t: 0, timer: 0 });
  const drag = useRef<{ x: number; y: number; moved: boolean; id: number } | null>(null);
  const cardTimer = useRef(0);
  const pending = useRef<{ month: number; openId?: string } | null>(null);
  const monthMs = useRef(MONTH_MS);
  const monthAt = useRef(0);
  const monthTick = useRef(0);
  const [monthTickState, setMonthTick] = useState(0);

  const term = termIdx === null ? null : (terms[termIdx] ?? null);
  const go = (s: Stage) => {
    stageRef.current = s;
    setStage(s);
  };

  const topBarH = () => root.current?.querySelector<HTMLElement>("[data-top]")?.offsetHeight ?? 56;
  /* ── 매 프레임: 정면 글자 자리 ── */
  const placeLabels = useCallback(() => {
    const sc = sceneRef.current;
    if (!sc) return;
    const st = stageRef.current;
    if (st === "sphere" || st === "forming") {
      // 대표 점마다 누를 자리(키보드 초점 · 탭), 올린 기수는 바깥 여백에 이름
      terms.forEach((t, i) => {
        const el = termEls.current.get(t.term);
        if (!el) return;
        const p = sc.labelAnchor(i);
        el.style.transform = `translate3d(${(p.x - 22).toFixed(1)}px, ${(p.y - 22).toFixed(1)}px, 0)`;
        el.style.zIndex = String(10 + Math.round(p.front * 10));
        el.style.visibility = p.front < 0.25 ? "hidden" : ""; // 구 뒤쪽 깊숙한 대표 점은 앞으로 돌아올 때까지 누르지 않음(hitTest와 같은 기준)
      });
      const co = callout.current;
      const hi = hoverRef.current;
      if (co && hi !== null && st === "sphere") {
        const c = sc.calloutAt(hi);
        // 이름이 화면 밖으로 나가지 않게(휴대폰 좁은 폭): 선 끝은 그대로 두고 글자만 안쪽으로
        const w = co.offsetWidth;
        const x = c.side === "right" ? Math.min(c.x, window.innerWidth - 12 - w - 8) : c.side === "left" ? Math.max(c.x, 12 + w + 8) : c.x;
        co.dataset.side = c.side;
        co.style.transform = `translate3d(${x.toFixed(1)}px, ${c.y.toFixed(1)}px, 0)`;
      }
      return;
    }
    const ti = termRef.current;
    if (ti === null) return;
    const t = terms[ti]!;
    const ri = sc.indexOf(t.term);
    if (st === "term" || st === "unfolding" || st === "month") {
      for (const m of t.months) {
        const el = monthEls.current.get(m.key);
        if (!el) continue;
        const [a, b] = spanOf(t, m);
        const p = sc.pointOn(ri, (a + b) / 2);
        const vert = window.innerWidth < NARROW;
        const x = vert ? p.x + 30 : p.x - el.offsetWidth / 2;
        const y = vert ? p.y - el.offsetHeight / 2 : p.y - el.offsetHeight - 40;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        // 위 막대 · 아래 버튼과 겹치는 자리의 다른 달 이름은 잠시 숨김(스크롤하면 다시 보임)
        const out = y < topBarH() + 4 || y + el.offsetHeight > window.innerHeight - 76;
        el.style.visibility = out ? "hidden" : "";
      }
    }
    if (st === "month") {
      const m = t.months[monthRef.current];
      if (!m) return;
      for (const it of m.items) {
        const el = itemEls.current.get(it.id);
        const off = offsets.current.get(it.id);
        if (!el || !off) continue;
        const p = sc.pointOn(ri, uOf(t, m, it));
        el.style.transform = `translate3d(${(p.x + off.dx).toFixed(1)}px, ${(p.y + off.dy).toFixed(1)}px, 0)`;
        el.dataset.side = off.side;
        el.style.setProperty("--stem", `${Math.abs(off.dy) - (off.side === "up" ? el.offsetHeight : 0)}px`);
      }
    }
  }, [terms]);

  /* ── 한 달 화면 이름 배치(도착할 카메라 기준으로 미리): 겹치면 줄을 바꾸고, 글자를 줄이거나 숨기지 않는다 ── */
  const layoutMonth = useCallback(
    (ti: number, mi: number) => {
      const sc = sceneRef.current;
      const t = terms[ti];
      const m = t?.months[mi];
      if (!sc || !t || !m) return;
      const ri = sc.indexOf(t.term);
      const cam = sc.spanCam(spanOf(t, m));
      const vert = window.innerWidth < NARROW;
      const pts = m.items.map((it) => ({ it, p: sc.pointAt(ri, uOf(t, m, it), cam), w: itemEls.current.get(it.id)?.offsetWidth ?? 120, h: itemEls.current.get(it.id)?.offsetHeight ?? 30 }));
      offsets.current.clear();
      const half = sc.halfPx(cam);
      if (vert) {
        // 휴대폰: 길 오른쪽에 날짜 순서대로, 겹치면 아래로 밀어 간격 확보(위 막대 아래부터)
        const top = (root.current?.querySelector<HTMLElement>("[data-top]")?.offsetHeight ?? 56) + 8;
        const bottom = window.innerHeight - 84;
        let y = -Infinity;
        const placed = pts.map(({ it, p, h }) => {
          y = Math.max(p.y - h / 2, y + h + 6, top);
          return { it, p, y, h };
        });
        const over = (placed.at(-1)?.y ?? 0) + (placed.at(-1)?.h ?? 0) - bottom;
        const lift = over > 0 ? Math.min(over, Math.max(0, (placed[0]?.y ?? top) - top)) : 0;
        for (const q of placed) offsets.current.set(q.it.id, { dx: half + 22, dy: q.y - lift - q.p.y, side: "right" });
        return;
      }
      // 데스크톱: 리본 위 · 아래로 날짜 자리 그대로. 다른 이름과 겹치면 한 줄 더 바깥으로(위아래 번갈아). 리본 띠와도 겹치지 않게
      const boxes: { l: number; t: number; r: number; b: number }[] = [];
      const topLimit = (root.current?.querySelector<HTMLElement>("[data-top]")?.offsetHeight ?? 56) + 6;
      const bottomLimit = window.innerHeight - 70;
      const free = (q: { l: number; t: number; r: number; b: number }) => q.t >= topLimit && q.b <= bottomLimit && !boxes.some((o) => q.l < o.r + 10 && q.r > o.l - 10 && q.t < o.b + 6 && q.b > o.t - 6);
      pts.forEach(({ it, p, w, h }, k) => {
        const sides: ("up" | "down")[] = k % 2 === 0 ? ["up", "down"] : ["down", "up"];
        let pick: { side: "up" | "down"; dy: number } | null = null;
        for (let level = 0; level < 10 && !pick; level++) {
          for (const side of sides) {
            const gap = half + 18 + level * (h + 10);
            const dy = side === "up" ? -gap - h : gap;
            const box = { l: p.x - w / 2, r: p.x + w / 2, t: p.y + dy, b: p.y + dy + h };
            if (free(box)) {
              pick = { side, dy };
              boxes.push(box);
              break;
            }
          }
        }
        pick ??= { side: sides[0]!, dy: -(half + 18) - h };
        offsets.current.set(it.id, { dx: -w / 2, dy: pick.dy, side: pick.side });
      });
    },
    [terms],
  );

  /* ── 장면 준비 ── */
  const ensureScene = useCallback(async () => {
    if (sceneRef.current) return sceneRef.current;
    const { NetworkScene } = await import("./network-scene");
    const el = canvas.current;
    const r = root.current;
    if (!el || !r) return null;
    const css = getComputedStyle(r);
    const v = (n: string) => css.getPropertyValue(n).trim();
    const sc = new NetworkScene(
      el,
      { dot: v("--net-dot"), line: v("--net-line"), faint: v("--net-faint"), bg: v("--net-bg") },
      terms.map((t) => ({ term: t.term, items: t.months.flatMap((mo) => mo.items.map((it) => ({ id: it.id, u: uOf(t, mo, it) }))) })),
      { reduced: reduced.current, mobile: window.innerWidth < NARROW || matchMedia("(pointer: coarse)").matches },
    );
    sc.frameHook = placeLabels;
    sceneRef.current = sc;
    return sc;
  }, [placeLabels, terms]);

  const fit = useCallback(() => {
    const sc = sceneRef.current;
    const r = root.current;
    if (!sc || !r) return;
    const top = r.querySelector<HTMLElement>("[data-top]")?.offsetHeight ?? 56;
    setNarrow(window.innerWidth < NARROW);
    sc.layout(r.clientWidth, r.clientHeight, window.devicePixelRatio || 1, { top: top + 8, bottom: window.innerWidth < NARROW ? 84 : 40 });
    sc.invalidate();
  }, []);

  /* ── 요약 → 구 ── */
  const openRecord = useCallback(async () => {
    if (stageRef.current !== "closed" || busy.current) return;
    busy.current = true;
    // 요약 타임라인 점의 화면 자리(지금 보이는 그대로)에서 퍼지기 시작
    const starts: DotStart[] = [];
    summary.current?.querySelectorAll<HTMLElement>("[data-dot-id]").forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.bottom < 0 || rect.top > window.innerHeight) return;
      for (const id of (el.dataset.dotId ?? "").split(" ")) if (id) starts.push({ id, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
    });
    go("forming");
    setAnnounce("전체 활동 기록. 기수마다 연결망 하나예요.");
    document.documentElement.dataset.recordOpen = "";
    const sc = await ensureScene();
    if (!sc) {
      busy.current = false;
      return;
    }
    fit();
    sc.start();
    sc.formFrom(starts, FORM_MS, () => {
      busy.current = false;
      go("sphere");
      // 초점은 대화상자 자체에(기수명에 두면 '올림'으로 여겨져 회전이 멈춤). Tab으로 기수명에 간다
      root.current?.focus({ preventScroll: true });
    });
  }, [ensureScene, fit]);

  const closeRecord = useCallback(() => {
    if (busy.current) return;
    setCard(null);
    setListOpen(false);
    go("closed");
    delete document.documentElement.dataset.recordOpen;
    window.setTimeout(() => {
      sceneRef.current?.stop();
      enterBtn.current?.focus({ preventScroll: true });
    }, 260);
  }, []);

  /* ── 구 → 기수 ── */
  const openMonth = useCallback(
    (mi: number, ms = MONTH_MS) => {
      const ti = termRef.current;
      const t = ti === null ? null : terms[ti];
      const m = t?.months[mi];
      const sc = sceneRef.current;
      if (!t || !m || !sc || ti === null) return;
      monthRef.current = mi;
      setMonthIdx(mi);
      setCard(null);
      go("month");
      setAnnounce(`${t.term}기 ${spokenMonth(m.ym)}, 활동 ${m.items.length}개`);
      // 이름 크기를 잰 뒤 배치(그려진 직후, 아래 효과에서)
      monthMs.current = ms;
      monthAt.current = performance.now();
      monthTick.current += 1;
      setMonthTick(monthTick.current);
    },
    [terms],
  );

  const enterTerm = useCallback(
    async (ti: number, then?: { month: number; openId?: string }) => {
      const sc = sceneRef.current;
      const t = terms[ti];
      if (!sc || !t || busy.current || stageRef.current !== "sphere") return;
      busy.current = true;
      termRef.current = ti;
      setTermIdx(ti);
      hoverTo(null);
      pending.current = then ?? null;
      go("unfolding");
      setAnnounce(`${t.term}기. 활동이 있는 달 ${t.months.length}개`);
      sc.unfold(sc.indexOf(t.term), UNFOLD_MS, () => {
        busy.current = false;
        go("term");
        const p = pending.current;
        pending.current = null;
        if (p) {
          openMonth(p.month, 0);
          if (p.openId) setCard(p.openId);
        } else monthEls.current.get(t.months[0]?.key ?? "")?.focus({ preventScroll: true });
      });
    },
    [hoverTo, openMonth, terms],
  );

  const back = useCallback(() => {
    const sc = sceneRef.current;
    if (!sc || busy.current) return;
    const st = stageRef.current;
    setCard(null);
    if (st === "month") {
      const t = terms[termRef.current ?? 0]!;
      go("term");
      setAnnounce(`${t.term}기`);
      sc.focusSpan(null, BACK_MS);
      monthEls.current.get(t.months[monthRef.current]?.key ?? "")?.focus({ preventScroll: true });
    } else if (st === "term") {
      busy.current = true;
      const t = terms[termRef.current ?? 0]!;
      go("unfolding");
      sc.fold(BACK_MS + 80, () => {
        busy.current = false;
        go("sphere");
        setAnnounce("전체 기수");
        termEls.current.get(t.term)?.focus({ preventScroll: true, focusVisible: kbd.current } as FocusOptions);
        if (!kbd.current) root.current?.focus({ preventScroll: true });
      });
    } else if (st === "sphere") closeRecord();
  }, [closeRecord, terms]);

  const step = useCallback(
    (dir: number) => {
      const t = terms[termRef.current ?? -1];
      if (!t || stageRef.current !== "month") return;
      const n = Math.min(t.months.length - 1, Math.max(0, monthRef.current + dir));
      if (n !== monthRef.current) openMonth(n, STEP_MS);
    },
    [openMonth, terms],
  );

  /* ── 목록에서 바로 ── */
  const pickFromList = useCallback(
    (id: string) => {
      const it = byId.get(id);
      if (!it) return;
      const ti = terms.findIndex((t) => t.term === it.term);
      const mi = terms[ti]?.months.findIndex((m) => m.items.some((x) => x.id === id)) ?? -1;
      if (ti < 0 || mi < 0) return;
      setListOpen(false);
      const st = stageRef.current;
      if (st === "sphere") void enterTerm(ti, { month: mi, openId: id });
      else if ((st === "term" || st === "month") && termRef.current === ti) {
        openMonth(mi, st === "month" ? STEP_MS : MONTH_MS);
        window.setTimeout(() => setCard(id), 60);
      } else if (st === "term" || st === "month") {
        // 다른 기수: 구로 짧게 되감은 뒤 그 기수 그 달로
        const sc = sceneRef.current;
        if (!sc || busy.current) return;
        busy.current = true;
        go("unfolding");
        sc.focusSpan(null, 0);
        sc.fold(220, () => {
          busy.current = false;
          go("sphere");
          void enterTerm(ti, { month: mi, openId: id });
        });
      }
    },
    [byId, enterTerm, openMonth, terms],
  );

  /* ── 효과 ── */
  useEffect(() => {
    reduced.current = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const onResize = () => {
      fit();
      if (stageRef.current === "month" && termRef.current !== null) {
        layoutMonth(termRef.current, monthRef.current);
        const t = terms[termRef.current]!;
        sceneRef.current?.focusSpan(spanOf(t, t.months[monthRef.current]!), 0);
      }
    };
    window.addEventListener("resize", onResize);
    window.visualViewport?.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.visualViewport?.removeEventListener("resize", onResize);
    };
  }, [fit, layoutMonth, terms]);
  useEffect(
    () => () => {
      sceneRef.current?.dispose();
      delete document.documentElement.dataset.recordOpen;
    },
    [],
  );
  // 버튼이 보이기 시작하면 3D 코드를 미리 받아 둔다(누를 때 기다리지 않게)
  useEffect(() => {
    const el = enterBtn.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) {
        void import("./network-scene");
        io.disconnect();
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  // 한 달 화면: 이름이 그려진 직후 크기를 재서 배치하고 카메라를 그 달로
  useLayoutEffect(() => {
    if (stage !== "month" || termIdx === null) return;
    const sc = sceneRef.current;
    const t = terms[termIdx];
    const mo = t?.months[monthIdx];
    if (!sc || !t || !mo) return;
    layoutMonth(termIdx, monthIdx);
    sc.focusSpan(spanOf(t, mo), monthMs.current);
    sc.invalidate();
  }, [layoutMonth, monthIdx, monthTickState, stage, termIdx, terms]);
  // 단계가 바뀌면 글자 자리를 한 번 다시
  useEffect(() => {
    sceneRef.current?.invalidate();
  }, [stage, monthIdx, termIdx, narrow]);

  /* ── 입력 ── */
  const onPointerDown = (e: React.PointerEvent) => {
    kbd.current = false;
    if ((e.target as Element).closest("[data-ui], button, a")) return;
    drag.current = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const sc = sceneRef.current;
    if (!sc) return;
    const d = drag.current;
    if (d && d.id === e.pointerId) {
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (!d.moved && Math.hypot(dx, dy) < 6) return;
      if (!d.moved) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      d.moved = true;
      d.x = e.clientX;
      d.y = e.clientY;
      if (stageRef.current === "sphere") {
        sc.drag(dx, dy);
        sc.invalidate();
      }
      return;
    }
    if (isMouse(e) && stageRef.current === "sphere") {
      const hit = sc.hitTest(e.clientX, e.clientY);
      if (hit !== hoverRef.current) {
        hoverTo(hit);
        sc.invalidate();
      }
    }
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    const sc = sceneRef.current;
    if (!sc || !d || d.id !== e.pointerId) return;
    if (d.moved) {
      // 휴대폰 한 달 화면: 위아래로 밀면 이전 · 다음 달
      return;
    }
    if (stageRef.current === "sphere") {
      const hit = sc.hitTest(e.clientX, e.clientY);
      // 마우스: 연결망을 누르면 들어가기. 휴대폰: 첫 탭은 기수 확인, 빈 곳을 누르면 해제
      if (hit !== null && (isMouse(e) || hoverRef.current === hit)) void enterTerm(hit);
      else hoverTo(hit);
    } else if (stageRef.current === "month") setCard(null);
  };
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    swipe.current = t && e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const s = swipe.current;
    const t = e.changedTouches[0];
    swipe.current = null;
    if (!s || !t || stageRef.current !== "month") return;
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    const vert = window.innerWidth < NARROW;
    const main = vert ? dy : dx;
    const cross = vert ? dx : dy;
    if (Math.abs(main) > 48 && Math.abs(main) > Math.abs(cross) * 1.3) step(main < 0 ? 1 : -1);
  };
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    // 한 번 굴리면 한 달: 트랙패드 관성은 잦아들 때까지 한 번으로 묶는다
    const onWheel = (e: WheelEvent) => {
      if (stageRef.current === "closed") return;
      e.preventDefault();
      if (stageRef.current !== "month") return;
      const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      const w = wheel.current;
      const now = performance.now();
      window.clearTimeout(w.timer);
      w.timer = window.setTimeout(() => (w.lock = false), 260);
      w.t = now;
      if (w.lock || Math.abs(d) < 4) return;
      w.lock = true;
      step(d > 0 ? 1 : -1);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [step]);
  useEffect(() => {
    if (stage === "closed") return;
    const onKey = (e: KeyboardEvent) => {
      kbd.current = true;
      if (e.key === "Escape") {
        e.preventDefault();
        if (card) setCard(null);
        else if (listOpen) setListOpen(false);
        else back();
        return;
      }
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || listOpen || stageRef.current !== "month") return;
      if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === "PageDown") {
        e.preventDefault();
        step(1);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault();
        step(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [back, card, listOpen, stage, step]);

  /* ── 미리보기(카메라는 움직이지 않는다) ── */
  const showCard = (id: string, delay: number) => {
    window.clearTimeout(cardTimer.current);
    cardTimer.current = window.setTimeout(() => setCard(id), delay);
  };
  const hideCard = () => {
    window.clearTimeout(cardTimer.current);
    cardTimer.current = window.setTimeout(() => setCard(null), 240);
  };
  const current = card ? byId.get(card) : undefined;
  const cardEl = useRef<HTMLElement>(null);
  // 미리보기 자리(데스크톱): 고른 이름 둘레(아래 · 위 · 오른쪽 · 왼쪽) 중 다른 활동 이름을 가장 덜 가리는 곳. 휴대폰은 아래 패널(CSS)
  useLayoutEffect(() => {
    const c = cardEl.current;
    const el = card ? itemEls.current.get(card) : null;
    if (!c || !el || narrow) return;
    const r = el.getBoundingClientRect();
    const W = c.offsetWidth || 300;
    const H = c.offsetHeight || 160;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const others = [...itemEls.current.entries()].filter(([id]) => id !== card).map(([, e]) => e.getBoundingClientRect());
    const top0 = 64;
    const cx = r.left + r.width / 2 - W / 2;
    // 이름들이 모인 띠의 위 · 아래 빈 곳도 후보(붐비는 달)
    const all = [...others, r];
    const bandTop = Math.min(...all.map((b) => b.top));
    const bandBottom = Math.max(...all.map((b) => b.bottom));
    const cands = [
      { x: cx, y: r.bottom + 10 },
      { x: cx, y: r.top - H - 10 },
      { x: r.right + 12, y: r.top + r.height / 2 - H / 2 },
      { x: r.left - W - 12, y: r.top + r.height / 2 - H / 2 },
      { x: r.right + 12, y: r.bottom + 10 },
      { x: r.left - W - 12, y: r.bottom + 10 },
      { x: r.right + 12, y: r.top - H - 10 },
      { x: r.left - W - 12, y: r.top - H - 10 },
      { x: cx, y: bandTop - H - 14 },
      { x: cx, y: bandBottom + 14 },
      { x: 16, y: top0 },
      { x: vw - W - 16, y: top0 },
      { x: 16, y: vh - H - 76 },
      { x: vw - W - 16, y: vh - H - 76 },
    ].map((q, k) => {
      const x = Math.min(vw - W - 16, Math.max(16, q.x));
      const y = Math.min(vh - H - 76, Math.max(top0, q.y));
      const hit = (b: DOMRect) => Math.max(0, Math.min(x + W, b.right + 6) - Math.max(x, b.left - 6)) * Math.max(0, Math.min(y + H, b.bottom + 6) - Math.max(y, b.top - 6));
      const cover = others.reduce((a, b) => a + hit(b), 0) + hit(r) * 10;
      // 가리는 이름이 없는 곳 중 고른 이름에 가장 가까운 곳
      const near = Math.hypot(x + W / 2 - (r.left + r.width / 2), y + H / 2 - (r.top + r.height / 2));
      return { x, y, score: cover * 1000 + near + k };
    });
    const best = cands.sort((a, b) => a.score - b.score)[0]!;
    c.style.left = `${best.x}px`;
    c.style.top = `${best.y}px`;
    c.style.bottom = "";
  }, [card, narrow]);

  const m = term && stage === "month" ? term.months[monthIdx] : undefined;
  const open = stage !== "closed";
  const backLabel = stage === "month" ? `${term?.term}기 전체` : stage === "term" || stage === "unfolding" ? "전체 기수" : "요약으로";

  return (
    <>
      <YearSummary
        ref={summary}
        semesters={semesters}
        entering={open}
        onEnter={() => void openRecord()}
        enterRef={(el) => {
          enterBtn.current = el;
        }}
      />

      <div
        ref={root}
        className={styles.record}
        data-stage={stage}
        data-open={open || undefined}
        role="dialog"
        aria-modal="true"
        aria-label="전체 활동 기록"
        tabIndex={-1}
        aria-hidden={!open}
        inert={!open}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={(e) => {
          if (isMouse(e) && hoverRef.current !== null) hoverTo(null);
        }}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <canvas ref={canvas} className={styles.canvas} aria-hidden />

        <div className={styles.top} data-top data-ui>
          <button type="button" className={styles.textButton} onClick={closeRecord}>
            요약으로
          </button>
          <p className={styles.brand}>{term && stage === "month" && m ? `${term.term}기 · ${yearMonth(m.ym)}` : term && stage === "term" ? `${term.term}기 활동 기록` : "HI-HIGH 활동 기록"}</p>
          <button type="button" className={styles.iconButton} aria-label="활동 목록" aria-expanded={listOpen} aria-controls="record-list" onClick={() => setListOpen((v) => !v)}>
            <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden>
              <path d="M3 5h14M3 10h14M3 15h9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none" />
            </svg>
          </button>
        </div>

        {/* 구: 대표 점마다 누를 자리(키보드 초점 · 탭). 올리거나 초점이 가면 바깥 여백에 기수명 */}
        <div className={styles.terms} hidden={stage !== "sphere" && stage !== "forming"}>
          {terms.map((t, i) => (
            <button
              key={t.term}
              type="button"
              ref={(el) => {
                if (el) termEls.current.set(t.term, el);
                else termEls.current.delete(t.term);
              }}
              className={styles.repDot}
              data-hover={hover === i ? "" : undefined}
              aria-label={`${t.term}기 활동 기록 열기, 활동이 있는 달 ${t.months.length}개`}
              onClick={() => {
                // 휴대폰: 첫 탭은 기수 확인(이름 표시), 한 번 더 누르거나 이름을 누르면 들어가기
                if (narrow && hoverRef.current !== i) hoverTo(i);
                else void enterTerm(i);
              }}
              onPointerEnter={(e) => isMouse(e) && hoverTo(i)}
              onFocus={(e) => e.currentTarget.matches(":focus-visible") && hoverTo(i)}
              onBlur={() => !narrow && hoverTo(null)}
            />
          ))}
          {hover !== null && terms[hover] && stage === "sphere" && (
            <button ref={callout} type="button" className={styles.callout} data-ui onClick={() => void enterTerm(hover)} onPointerEnter={(e) => isMouse(e) && hoverTo(hover)} aria-label={`${terms[hover]!.term}기 활동 기록 열기`}>
              <b>{terms[hover]!.term}기</b>
              <span>
                활동 {terms[hover]!.months.reduce((n, mo) => n + mo.items.length, 0)}개 · {narrow ? "눌러서 보기" : "클릭해서 보기"}
              </span>
            </button>
          )}
        </div>

        {/* 기수 타임라인: 활동이 있는 달 */}
        {term && (
          <div className={styles.months} hidden={stage !== "term" && stage !== "month" && stage !== "unfolding"}>
            {term.months.map((mo, i) => (
              <button
                key={mo.key}
                type="button"
                ref={(el) => {
                  if (el) monthEls.current.set(mo.key, el);
                  else monthEls.current.delete(mo.key);
                }}
                className={styles.monthName}
                data-cur={stage === "month" && i === monthIdx ? "" : undefined}
                aria-current={stage === "month" && i === monthIdx ? "true" : undefined}
                aria-label={`${spokenMonth(mo.ym)}, 활동 ${mo.items.length}개`}
                onClick={() => (stage === "month" && i === monthIdx ? undefined : openMonth(i, stage === "month" ? STEP_MS : MONTH_MS))}
              >
                <b>{Number(mo.ym.slice(5, 7))}월</b>
                <span>{mo.ym.slice(0, 4)}</span>
              </button>
            ))}
          </div>
        )}

        {/* 한 달: 활동 이름 · 날짜(정면 텍스트) */}
        {term && m && (
          <ul key={m.key} className={styles.items} aria-label={`${term.term}기 ${spokenMonth(m.ym)} 활동`}>
            {m.items.map((it) => {
              return (
                <li key={it.id}>
                  <button
                    type="button"
                    ref={(el) => {
                      if (el) itemEls.current.set(it.id, el);
                      else itemEls.current.delete(it.id);
                    }}
                    className={styles.item}
                    data-major={it.major || undefined}
                    data-active={card === it.id || undefined}
                    data-upcoming={it.status === "upcoming" || undefined}
                    aria-label={`${it.title}, ${fullDate(it)}, ${it.kind}${it.status === "upcoming" ? ", 예정" : ""}`}
                    aria-describedby={card === it.id ? "record-card" : undefined}
                    onPointerEnter={(e) => isMouse(e) && showCard(it.id, card ? 90 : 150)}
                    onPointerLeave={(e) => isMouse(e) && hideCard()}
                    onFocus={() => showCard(it.id, 0)}
                    onClick={() => {
                      // 달을 고른 탭이 막 나타난 이름에 다시 눌리지 않게
                      if (performance.now() - monthAt.current > 350) setCard(it.id);
                    }}
                  >
                    <span className={styles.itemName}>{it.short || it.title}</span>
                    <span className={styles.itemDate}>{formatRoadmapRange(it.start, it.end)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {current && (
          <article
            key={current.id}
            id="record-card"
            className={styles.card}
            data-ui
            ref={cardEl}
            aria-label={`${current.title} 미리보기`}
            onPointerEnter={(e) => isMouse(e) && window.clearTimeout(cardTimer.current)}
            onPointerLeave={(e) => isMouse(e) && hideCard()}
          >
            {current.photoId && (
              // eslint-disable-next-line @next/next/no-img-element -- 드라이브 사진은 /api/img 경로로만(규칙 11), 작은 미리보기 한 장이라 next/image 최적화 불필요
              <img className={styles.photo} src={`/api/img/${current.photoId}?w=480`} alt={`${current.title} 활동 사진`} />
            )}
            <div className={styles.cardBody}>
              <p className={styles.meta}>
                {current.term}기 · {current.kind}
                <span className={styles.state} data-status={current.status}>
                  {current.status === "upcoming" ? "예정" : "지난 활동"}
                </span>
              </p>
              <h2 className={styles.cardTitle}>{current.title}</h2>
              <p className={styles.date}>{fullDate(current)}</p>
              {current.summary && <p className={styles.summary}>{toParagraphs(current.summary)[0]}</p>}
              {(current.archiveHref || (current.status === "upcoming" && current.applyHref)) && (
                <div className={styles.cardActions}>
                  {current.archiveHref && <Link href={current.archiveHref}>아카이브에서 보기</Link>}
                  {current.status === "upcoming" && current.applyHref && (
                    <a href={current.applyHref} target="_blank" rel="noopener noreferrer">
                      신청 사이트에서 보기
                    </a>
                  )}
                </div>
              )}
              {narrow && (
                <button type="button" className={styles.textButton} onClick={() => setCard(null)}>
                  닫기
                </button>
              )}
            </div>
          </article>
        )}

        <button type="button" className={styles.back} data-ui hidden={stage === "forming"} onClick={back}>
          {backLabel}
        </button>
        {stage === "month" && term && (
          <p className={styles.hint} data-ui aria-hidden>
            {narrow ? "위아래로 밀면 다른 달" : "스크롤하면 다른 달"}
          </p>
        )}
        {scheduleFailed && stage === "sphere" && <p className={styles.note}>신청 사이트 일정을 불러오지 못해 지난 기록만 보여요.</p>}
        <p className="hero-sr" aria-live="polite">
          {announce}
        </p>

        <RecordList open={listOpen} items={items} terms={terms} onClose={() => setListOpen(false)} onPick={pickFromList} />
      </div>
    </>
  );
}

function RecordList({ open, items, terms, onClose, onPick }: { open: boolean; items: RecordItem[]; terms: TermModel[]; onClose: () => void; onPick: (id: string) => void }) {
  const [mode, setMode] = useState<"term" | "month">("term");
  const byMonth = useMemo(() => compareByMonth(items.map<RoadmapItem>((s) => ({ id: s.id, term: s.term, start: s.start, end: s.end, title: s.title, kind: s.kind }))), [items]);
  return (
    <aside id="record-list" className={styles.list} data-ui data-open={open || undefined} aria-label="활동 목록" inert={!open}>
      <div className={styles.listHead}>
        <div className={styles.listTabs} role="tablist">
          <button type="button" role="tab" aria-selected={mode === "term"} onClick={() => setMode("term")}>
            기수별
          </button>
          <button type="button" role="tab" aria-selected={mode === "month"} onClick={() => setMode("month")}>
            같은 달 비교
          </button>
        </div>
        <button type="button" className={styles.textButton} onClick={onClose}>
          닫기
        </button>
      </div>
      {mode === "term" ? (
        [...terms].reverse().map((t) => (
          <section key={t.term} className={styles.listTerm}>
            <h3>{t.term}기</h3>
            {t.months.map((mo) => (
              <div key={mo.key} className={styles.listMonth}>
                <h4>{yearMonth(mo.ym)}</h4>
                <ul>
                  {mo.items.map((s) => (
                    <li key={s.id}>
                      <button type="button" onClick={() => onPick(s.id)}>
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
        <div>
          {byMonth.map((mo) => (
            <section key={mo.month} className={styles.listTerm}>
              <h3>{mo.month}월</h3>
              {mo.terms.map((t) => (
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
  );
}
