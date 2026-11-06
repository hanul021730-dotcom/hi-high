"use client";
// SCR-P05 로드맵 우주 지도 (FN-P12a, 2026-11-06). 활동 시네마처럼 화면 전체를 쓰는 몰입 화면.
// 기수 = 우주 구역 · 월 = 별자리(한 달 칸) · 활동 = 별. 배치는 lib/star-map.ts(서버에서 계산해 넘김), 배경은 sky.ts(한 번 그린 타일).
// 층: 배경(시차) → 지도 층(확대 배율로 늘어나는 것: 별 뒤 어둠 · 연결선) → 표시 층(별 · 이름 · 월 눈금 · 카드, 화면 고정 크기).
//   별 · 글자는 배율로 크기를 다시 계산하지 않고 매 프레임 위치만 옮긴다(측정: 배율 값을 바꾸면 한 번에 94ms, 위치만 옮기면 4ms · CPU 4배 느림 기준).
// 카메라: 끌기는 손가락을 그대로 따라가고(놓으면 짧게만 미끄러짐), 휠 · 방향키 · 확대는 목표 자리를 빠르게 따라간다.
//   별을 눌러도 확대하지 않는다. 카드가 들어갈 자리가 없을 때만 그만큼 최소로 옮긴다(앞 이동은 바로 대체되어 쌓이지 않음).
// 기본 화면: 데스크톱 2~3개월, 모바일 한 달. 위에는 기수 · 월 눈금, 아래에는 지금 위치와 월 · 기수 이동 · 전체 보기.
// 글자: 주요 행사명은 늘 보이고(멀리 보기 제외), 일반 활동명은 올리기 · 키보드 초점 · 선택 때. 겹치면 위 · 옆으로 옮기고 안 되면 감춘다.
// 입장: 같은 탭 처음이면 약 1.5초 "밤하늘이 열리는" 연출, 다시 오면 짧은 페이드. 모션 줄이기는 연출 · 반짝임 · 이동 애니메이션 없이 바로.
import Link from "next/link";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { thisMonthKST, toParagraphs } from "@/lib/format";
import { compareByMonth, formatRoadmapRange, type RoadmapItem, type RoadmapKind } from "@/lib/schemas/roadmap";
import { hash01, MAP, type PlacedStar, type StarCluster, type StarInput, type StarMap } from "@/lib/star-map";
import styles from "./cosmos.module.css";
import { farStars, galaxyBand, nearStars, readPalette } from "./sky";

export type CosmosStar = StarInput & {
  summary: string;
  photoId: string | null;
  archiveHref: string | null;
  applyHref?: string | null;
};
type Star = PlacedStar<CosmosStar>;
type Cam = { x: number; y: number; s: number };
type Flight = { from: Cam; to: Cam; t0: number; ms: number };
type Rect = { l: number; t: number; r: number; b: number };
type Place = "below" | "above" | "right" | "left";

const SEEN_KEY = "hihigh-cosmos-seen";
const FOLLOW = 18; // 휠 · 키 목표를 따라가는 빠르기(클수록 빨리 멈춤)
const FRICTION = 11; // 끌기를 놓은 뒤 미끄러짐이 줄어드는 빠르기
const NARROW = 760;
const GAP = 26; // 별과 카드 사이
const EDGE = 16; // 화면 가장자리 여백
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const yearMonth = (ym: string) => `${ym.slice(0, 4)} / ${ym.slice(5, 7)}`;
const monthNo = (ym: string) => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1;
const fullDate = (s: { start: string; end: string | null }) => `${s.start.slice(0, 4)}. ${formatRoadmapRange(s.start, s.end)}`;
/** 반복 타일 층 위치: 0 ~ -T 사이로 접는다 */
const wrap = (v: number, t: number) => ((((v % t) + t) % t) - t).toFixed(1);
const hit = (a: Rect, b: Rect, pad = 4) => a.l < b.r + pad && a.r > b.l - pad && a.t < b.b + pad && a.b > b.t - pad;

/* ── 별 하나(선택이 바뀌면 바뀐 별 둘만 다시 그린다) ── */
type StarProps = { star: Star; selected: boolean; register: (id: string, el: HTMLButtonElement | null) => void; onPick: (id: string) => void; onReveal: (id: string) => void };
const StarButton = memo(function StarButton({ star: s, selected, register, onPick, onReveal }: StarProps) {
  const ref = useCallback((el: HTMLButtonElement | null) => register(s.id, el), [register, s.id]);
  return (
    <button
      ref={ref}
      type="button"
      data-star={s.id}
      className={styles.star}
      data-major={s.major || undefined}
      data-status={s.status}
      data-selected={selected || undefined}
      aria-label={`${s.title}, ${fullDate(s)}, ${s.kind}, ${s.status === "upcoming" ? "예정 활동" : "지난 활동"}`}
      aria-haspopup="dialog"
      aria-pressed={selected}
      style={
        {
          "--k": `${Math.min(s.order * 45, 650)}ms`,
          "--tw": `${(4 + hash01(s.id, 5) * 5).toFixed(2)}s`,
          "--td": `${(-hash01(s.id, 6) * 9).toFixed(2)}s`,
        } as React.CSSProperties
      }
      onFocus={() => onReveal(s.id)}
      onClick={(e) => {
        e.stopPropagation();
        onPick(s.id);
      }}
    >
      {/* 반짝임은 별마다 한 가지 애니메이션(번지는 빛)만: 별 수만큼 늘어나는 매 프레임 비용을 줄인다 */}
      <i className={styles.halo} aria-hidden>
        {s.major && <i className={styles.flare} />}
      </i>
      <i className={styles.dot} aria-hidden />
      <span className={styles.name} data-name={s.major ? "major" : "minor"} aria-hidden>
        {s.title}
      </span>
    </button>
  );
});

/* ── 목록 보기(날짜 · 이름으로 빠르게 찾기). 지도 상태가 바뀌어도 다시 그리지 않는다 ── */
type ListProps = { open: boolean; stars: Star[]; zones: StarMap["zones"]; onClose: () => void; onPick: (id: string) => void };
const CosmosList = memo(function CosmosList({ open, stars, zones, onClose, onPick }: ListProps) {
  const [mode, setMode] = useState<"term" | "month">("term");
  const terms = useMemo(
    () =>
      zones.map((z) => {
        const own = stars.filter((s) => s.term === z.term);
        return { term: z.term, months: [...new Set(own.map((s) => s.month))].map((month) => ({ month, stars: own.filter((s) => s.month === month) })) };
      }),
    [stars, zones],
  );
  const byMonth = useMemo(() => compareByMonth(stars.map<RoadmapItem>((s) => ({ id: s.id, term: s.term, start: s.start, end: s.end, title: s.title, kind: s.kind as RoadmapKind }))), [stars]);
  return (
    <aside id="cosmos-list" className={styles.list} data-ui data-open={open || undefined} aria-label="활동 목록" inert={!open}>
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
  );
});

export function RoadmapCosmos({ map, scheduleFailed }: { map: StarMap<CosmosStar>; scheduleFailed: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const far = useRef<HTMLDivElement>(null);
  const band = useRef<HTMLDivElement>(null);
  const near = useRef<HTMLDivElement>(null);
  const ruler = useRef<HTMLDivElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLElement>(null);
  const link = useRef<HTMLDivElement>(null);
  const cam = useRef<Cam>({ x: 0, y: 0, s: 1 });
  const goal = useRef<Cam>({ x: 0, y: 0, s: 1 });
  const vel = useRef({ x: 0, y: 0 });
  const flight = useRef<Flight | null>(null);
  const frame = useRef(0);
  const last = useRef(0);
  const restTimer = useRef(0);
  const dragged = useRef(false);
  const inset = useRef({ top: 120, bottom: 100 }); // 위(조작 줄 + 눈금) · 아래(조작 줄) 높이. 처음과 화면 크기가 바뀔 때 잰다
  const starEls = useRef(new Map<string, HTMLButtonElement>());
  const monthEls = useRef(new Map<string, HTMLSpanElement>());
  const termEls = useRef(new Map<number, HTMLSpanElement>());
  const sizes = useRef(new Map<HTMLElement, { w: number; h: number }>()); // 글자 크기(화면 고정이라 한 번만 잼)
  const places = useRef(new Map<HTMLElement, Place | "hide">());
  const para = useRef({ x: 0, y: 0, fx: 0, fy: 0, nx: 0, ny: 0, bx: 0 }); // 배경 시차 누적
  const selectedRef = useRef<string | null>(null);
  const prevSelected = useRef<string | null>(null);
  const mstep = useRef(0);
  const lod = useRef("");
  const vp = useRef({ w: 1440, h: 900 }); // 화면 크기(처음 · 크기 바뀔 때 잼)
  const laidS = useRef(0); // 별 · 눈금 자리를 마지막으로 잡은 배율
  const track = useRef<HTMLDivElement>(null);
  const tickTrack = useRef<HTMLDivElement>(null);
  const cardSize = useRef({ w: 340, h: 300 });
  const beforeAll = useRef<Cam | null>(null); // 전체 보기 전에 보던 자리
  const cardOff = useRef({ dx: GAP, dy: -90 }); // 고른 별 기준 카드 자리(열 때 정함)

  const [selected, setSelected] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [overview, setOverview] = useState(false); // 전체 보기 중인지
  const [here, setHere] = useState<{ key: string; term: number; month: string; x: number } | null>(null);

  const starById = useMemo(() => new Map(map.stars.map((s) => [s.id, s])), [map.stars]);
  const current = selected ? starById.get(selected) : undefined;
  const months = useMemo(() => [...map.clusters].sort((a, b) => a.x - b.x), [map.clusters]);
  // 달마다 별 뒤 어둠(글자 읽을 자리)과 세로 가운데
  const clusterInfo = useMemo(
    () =>
      new Map(
        map.clusters.map((c) => {
          const own = map.stars.filter((s) => s.cluster === c.key);
          const ys = own.map((s) => s.y);
          const xs = own.map((s) => s.x);
          return [c.key, { cy: (Math.min(...ys) + Math.max(...ys)) / 2, rx: (Math.max(...xs) - Math.min(...xs)) / 2 + 110, ry: (Math.max(...ys) - Math.min(...ys)) / 2 + 100 }];
        }),
      ),
    [map.clusters, map.stars],
  );

  // 활동이 있는 범위(+여백). 이 바깥으로는 빈 화면이 생기지 않게 막는다
  const box = useMemo(() => {
    if (map.stars.length === 0) return { x0: 0, x1: map.width, y0: 0, y1: map.height };
    const ys = map.stars.map((s) => s.y);
    return { x0: Math.min(...map.zones.map((z) => z.x0)) - 40, x1: Math.max(...map.zones.map((z) => z.x1)) + 40, y0: Math.min(...ys) - 150, y1: Math.max(...ys) + 120 };
  }, [map]);

  /* ── 카메라 ── */
  // 화면 크기는 처음 · 크기가 바뀔 때만 잰다(프레임마다 읽으면 브라우저가 스타일 계산을 앞당겨 해야 해서 느려짐)
  const view = useCallback(() => {
    const { w, h } = vp.current;
    return { w, h, top: inset.current.top, bottom: h - inset.current.bottom };
  }, []);
  const toScreen = useCallback((wx: number, wy: number) => ({ x: wx * cam.current.s + cam.current.x, y: wy * cam.current.s + cam.current.y }), []);
  /** 기본 배율: 데스크톱은 2~3개월, 모바일은 한 달이 한 화면에 */
  const baseScale = useCallback(() => {
    const w = vp.current.w;
    const monthsOnScreen = w < NARROW ? 1.12 : w >= 1280 ? 2.6 : 2.2;
    return w / (monthsOnScreen * MAP.monthWidth);
  }, []);
  const limits = useCallback(() => {
    const { w } = vp.current;
    const h = vp.current.h - inset.current.top - inset.current.bottom;
    const fit = Math.min(h / (box.y1 - box.y0), w / (box.x1 - box.x0)); // 전체가 한 화면에
    return { min: Math.max(0.06, Math.min(fit, 0.5)), max: w < NARROW ? 1.4 : 1.7 };
  }, [box]);
  /** 화면 크기 · 확대율에 맞춘 이동 범위 */
  const bound = useCallback(
    (c: Cam): Cam => {
      if (!root.current) return c;
      const { min, max } = limits();
      const { w, top, bottom: bot } = view();
      const h = bot - top;
      const s = clamp(c.s, min, max);
      if (s !== c.s) {
        // 배율이 막히면 보던 가운데를 그대로 두고 배율만 맞춘다
        const wx = (w / 2 - c.x) / c.s;
        const wy = (top + h / 2 - c.y) / c.s;
        c = { x: w / 2 - wx * s, y: top + h / 2 - wy * s, s };
      }
      const cw = (box.x1 - box.x0) * s;
      const ch = (box.y1 - box.y0) * s;
      const x = cw <= w ? w / 2 - ((box.x0 + box.x1) / 2) * s : clamp(c.x, w - box.x1 * s, -box.x0 * s);
      const y = ch <= h ? top + h / 2 - ((box.y0 + box.y1) / 2) * s : clamp(c.y, bot - box.y1 * s, top - box.y0 * s);
      return { x, y, s };
    },
    [box, limits, view],
  );

  /** 카드 자리(데스크톱: 별 옆, 넘치면 반대쪽 · 위아래로 맞춤. 모바일: 아래 패널이라 CSS가 정함) */
  const cardRect = useCallback((sx: number, sy: number): Rect | null => {
    if (!card.current || !root.current) return null;
    const { w, top, bottom: bot } = view();
    const { w: cw, h: ch } = cardSize.current;
    if (w < NARROW) return { l: 0, t: vp.current.h - ch - 12, r: w, b: vp.current.h };
    const l = clamp(sx + cardOff.current.dx, EDGE, w - EDGE - cw);
    const t = clamp(sy + cardOff.current.dy, top + 8, Math.max(top + 8, bot - ch - 8));
    return { l, t, r: l + cw, b: t + ch };
  }, [view]);

  const paint = useCallback(() => {
    const el = root.current;
    if (!el) return;
    const { x, y, s } = cam.current;
    if (world.current) world.current.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${s.toFixed(4)})`;
    // 시차(누적): 먼 별은 아주 조금, 은하 띠는 조금, 가까운 별은 조금 더. 카드를 보는 동안은 더 약하게
    const p = para.current;
    const k = selectedRef.current ? 0.3 : 1;
    const dx = x - p.x;
    const dy = y - p.y;
    p.x = x;
    p.y = y;
    p.fx += dx * 0.03 * k;
    p.fy += dy * 0.03 * k;
    p.nx += dx * 0.2 * k;
    p.ny += dy * 0.2 * k;
    p.bx += dx * 0.12 * k;
    // 배경은 다시 그리지 않고 한 장 더 큰 층을 타일 크기 안에서 옮긴다(그림 위치를 바꾸면 매 프레임 화면 전체를 다시 칠함)
    if (far.current) far.current.style.transform = `translate3d(${wrap(p.fx, 1024)}px, ${wrap(p.fy, 1024)}px, 0)`;
    if (near.current) near.current.style.transform = `translate3d(${wrap(p.nx, 1400)}px, ${wrap(p.ny, 1400)}px, 0)`;
    if (band.current) {
      const bandY = y + (MAP.height / 2) * s; // 은하 띠는 활동 흐름과 같은 높이에 머문다
      band.current.style.transform = `translate3d(${wrap(p.bx, 2400)}px, ${(bandY - vp.current.h / 2).toFixed(1)}px, 0)`;
    }
    // 별 · 이름 · 월 눈금: 배율이 바뀔 때만 하나하나 자리를 다시 잡고(크기는 화면 고정),
    // 옮기기만 할 때는 감싼 층 하나만 움직인다(끌기 · 월 이동은 거의 이 경우)
    if (s !== laidS.current) {
      laidS.current = s;
      for (const st of map.stars) {
        const b = starEls.current.get(st.id);
        if (b) b.style.translate = `${(st.x * s).toFixed(1)}px ${(st.y * s).toFixed(1)}px`;
      }
      for (const c of map.ticks) {
        const m = monthEls.current.get(c.key);
        if (m) m.style.translate = `${(c.x * s).toFixed(1)}px 0`;
      }
    }
    if (track.current) track.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    if (tickTrack.current) tickTrack.current.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
    // 기수 이름: 구역 안에서 화면 왼쪽에 붙어 따라온다
    for (const z of map.zones) {
      const t = termEls.current.get(z.term);
      if (!t) continue;
      const tw = sizes.current.get(t)?.w ?? 40;
      const l = z.x0 * s + x + 12;
      const r = z.x1 * s + x - 12;
      t.style.translate = `${clamp(EDGE + 4, l, r - tw).toFixed(1)}px 0`;
    }
    // 멀리 볼수록 월 눈금을 듬성듬성(겹치지 않게)
    const px = MAP.monthWidth * s;
    const step = px >= 96 ? 1 : px >= 48 ? 2 : px >= 30 ? 3 : 6;
    if (step !== mstep.current) {
      mstep.current = step;
      el.dataset.mstep = String(step);
    }
    const level = s < 0.42 ? "far" : s < 0.85 ? "mid" : "near";
    if (level !== lod.current) {
      lod.current = level;
      el.dataset.lod = level;
    }
    // 카드 · 연결선: 고른 별을 따라간다
    const id = selectedRef.current;
    const st = id ? starById.get(id) : undefined;
    if (st && card.current) {
      const sp = { x: st.x * s + x, y: st.y * s + y };
      const r = cardRect(sp.x, sp.y);
      if (vp.current.w < NARROW) {
        card.current.style.translate = "";
        if (link.current) link.current.style.opacity = "0";
      } else if (r) {
        card.current.style.translate = `${r.l.toFixed(1)}px ${r.t.toFixed(1)}px`;
        if (link.current) {
          const ex = sp.x < r.l ? r.l : sp.x > r.r ? r.r : sp.x;
          const ey = clamp(sp.y, r.t + 18, r.b - 18);
          const len = Math.hypot(ex - sp.x, ey - sp.y) - 12;
          const inView = sp.x > 0 && sp.x < vp.current.w && sp.y > inset.current.top && sp.y < vp.current.h - inset.current.bottom;
          link.current.style.opacity = inView && len > 4 && len < 160 ? "1" : "0";
          const a = Math.atan2(ey - sp.y, ex - sp.x);
          link.current.style.scale = `${(Math.max(0, len) / 100).toFixed(3)} 1`; // 길이는 늘이기로(폭을 바꾸면 배치 계산이 다시 돎)
          link.current.style.translate = `${(sp.x + Math.cos(a) * 12).toFixed(1)}px ${(sp.y + Math.sin(a) * 12).toFixed(1)}px`;
          link.current.style.rotate = `${a.toFixed(4)}rad`;
        }
      }
    }
  }, [cardRect, map.stars, map.ticks, map.zones, starById]);

  /* ── 겹치는 이름 정리(멈췄을 때): 주요 행사명을 아래 → 위 → 오른쪽 → 왼쪽 순으로 놓아 보고, 안 되면 감춘다 ── */
  const arrange = useCallback(() => {
    const el = root.current;
    if (!el) return;
    const { w, top, bottom: bot } = view();
    const level = lod.current;
    const blocks: Rect[] = [{ l: 0, t: 0, r: w, b: top }, { l: 0, t: bot, r: w, b: vp.current.h }];
    const id = selectedRef.current;
    const sel = id ? starById.get(id) : undefined;
    if (sel && card.current) {
      const sp = toScreen(sel.x, sel.y);
      const r = cardRect(sp.x, sp.y);
      if (r) blocks.push(r);
    }
    const dots: Rect[] = [];
    const visible: { st: Star; x: number; y: number }[] = [];
    for (const st of map.stars) {
      const sp = toScreen(st.x, st.y);
      if (sp.x < -100 || sp.x > w + 100 || sp.y < -100 || sp.y > vp.current.h + 100) continue;
      const d = st.major ? 9 : 6;
      dots.push({ l: sp.x - d, t: sp.y - d, r: sp.x + d, b: sp.y + d });
      visible.push({ st, ...sp });
    }
    const kept: Rect[] = [];
    // 예정 · 고른 별 먼저, 그다음 날짜순
    const order = visible.filter((v) => v.st.major && v.st.id !== id).sort((a, b) => Number(b.st.status === "upcoming") - Number(a.st.status === "upcoming"));
    const off = new Set(map.stars.map((s) => s.id));
    for (const v of order) {
      off.delete(v.st.id);
      const name = starEls.current.get(v.st.id)?.querySelector<HTMLElement>("[data-name]");
      if (!name) continue;
      let size = sizes.current.get(name);
      if (!size) {
        size = { w: name.offsetWidth, h: name.offsetHeight };
        sizes.current.set(name, size);
      }
      let choice: Place | "hide" = "hide";
      if (level !== "far") {
        const { w: nw, h: nh } = size;
        const cands: [Place, Rect][] = [
          ["below", { l: v.x - nw / 2, t: v.y + 15, r: v.x + nw / 2, b: v.y + 15 + nh }],
          ["above", { l: v.x - nw / 2, t: v.y - 15 - nh, r: v.x + nw / 2, b: v.y - 15 }],
          ["right", { l: v.x + 15, t: v.y - nh / 2, r: v.x + 15 + nw, b: v.y + nh / 2 }],
          ["left", { l: v.x - 15 - nw, t: v.y - nh / 2, r: v.x - 15, b: v.y + nh / 2 }],
        ];
        for (const [place, r] of cands) {
          if (r.l < 4 || r.r > w - 4) continue;
          if (blocks.some((b) => hit(r, b)) || kept.some((k) => hit(r, k, 6)) || dots.some((d) => hit(r, d, 1) && !(d.l < v.x && d.r > v.x && d.t < v.y && d.b > v.y))) continue;
          choice = place;
          kept.push(r);
          break;
        }
      }
      if (places.current.get(name) !== choice) {
        places.current.set(name, choice);
        name.dataset.place = choice;
      }
    }
    // 화면 밖 · 일반 별 이름은 기본 자리로(올리거나 고를 때만 보임)
    for (const sid of off) {
      const name = starEls.current.get(sid)?.querySelector<HTMLElement>("[data-name]");
      if (name && places.current.get(name) && places.current.get(name) !== "below") {
        places.current.set(name, "below");
        name.dataset.place = "below";
      }
    }
  }, [cardRect, map.stars, starById, toScreen, view]);

  /** 움직이는 동안은 반짝임을 잠시 멈춘다(움직임에 매 프레임을 온전히 쓰도록) */
  const moving = useRef(false);
  const setMoving = useCallback((on: boolean) => {
    if (moving.current === on || !root.current) return;
    moving.current = on;
    if (on) root.current.dataset.moving = "";
    else delete root.current.dataset.moving;
  }, []);
  const onRest = useCallback(() => {
    window.clearTimeout(restTimer.current);
    restTimer.current = window.setTimeout(() => {
      if (frame.current) return; // 그 사이 다시 움직이기 시작했으면 다음 멈춤에
      setMoving(false);
      arrange();
      // 지금 화면 가운데가 어느 달 · 기수인지(아래 위치 표시, 활동이 없는 달도 그대로)
      const el = root.current;
      if (!el || map.ticks.length === 0) return;
      const cx = (vp.current.w / 2 - cam.current.x) / cam.current.s;
      let best = map.ticks[0]!;
      for (const c of map.ticks) if (Math.abs(c.x - cx) < Math.abs(best.x - cx)) best = c;
      setHere((h) => (h?.key === best.key ? h : { key: best.key, term: best.term, month: best.month, x: best.x }));
      const all = cam.current.s <= limits().min + 0.001;
      setOverview((v) => (v === all ? v : all));
    }, 60);
  }, [arrange, limits, map.ticks, setMoving]);

  // 프레임 함수는 ref로 부른다(자기 자신을 다음 프레임에 다시 부르기 위해)
  const tickRef = useRef<(now: number) => void>(() => {});
  const step = useCallback((now: number) => tickRef.current(now), []);
  /** 한 프레임: 비행(월 · 기수 이동 · 카드 자리) → 미끄러짐(끌기를 놓은 뒤) → 목표 따라가기(휠 · 키 · 확대) */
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
    setMoving(true);
    if (!frame.current) frame.current = requestAnimationFrame(step);
  }, [setMoving, step]);
  /** 목표 자리로(휠 · 키 · 확대 · 끌기): 즉시 범위를 지키고 부드럽게 따라간다 */
  const aim = useCallback(
    (next: Cam, immediate = false, rest = true) => {
      flight.current = null;
      goal.current = bound(next);
      if (immediate || reducedMotion()) {
        cam.current = { ...goal.current };
        paint();
        if (rest) onRest(); // 끌기 · 두 손가락 확대 중에는 손을 뗄 때 한 번만
        return;
      }
      kick();
    },
    [bound, kick, onRest, paint],
  );
  /** 다른 자리로 이동: 거리에 맞춘 짧은 시간. 이동 중에 또 부르면 지금 자리에서 새로 출발(쌓이지 않음) */
  const flyTo = useCallback(
    (target: Cam) => {
      const to = bound(target);
      vel.current = { x: 0, y: 0 };
      const from = { ...cam.current };
      const dist = Math.hypot(to.x - from.x, to.y - from.y) + Math.abs(Math.log(to.s / from.s)) * 400;
      if (dist < 1) return;
      if (reducedMotion()) {
        aim(to, true);
        return;
      }
      flight.current = { from, to, t0: performance.now(), ms: clamp(160 + dist * 0.18, 200, 520) };
      kick();
    },
    [aim, bound, kick],
  );
  const centerOn = useCallback((wx: number, wy: number, s: number): Cam => {
    const { w, top, bottom: bot } = view();
    return { x: w / 2 - wx * s, y: (top + bot) / 2 - wy * s, s };
  }, [view]);
  /** (px, py) 화면 점을 고정한 채 확대 · 축소 */
  const zoomAt = useCallback(
    (px: number, py: number, factor: number, immediate = false, rest = true) => {
      const { min, max } = limits();
      const g = flight.current ? cam.current : goal.current;
      const s = clamp(g.s * factor, min, max);
      aim({ x: px - (px - g.x) * (s / g.s), y: py - (py - g.y) * (s / g.s), s }, immediate, rest);
    },
    [aim, limits],
  );
  /** 한 달(별자리)로: 읽기 좋은 배율(지금이 멀면 기본 배율) */
  const goMonth = useCallback(
    (c: StarCluster) => {
      const base = baseScale();
      const s = cam.current.s < base * 0.8 ? base : cam.current.s;
      flyTo(centerOn(c.x, clusterInfo.get(c.key)?.cy ?? c.y, s));
    },
    [baseScale, centerOn, clusterInfo, flyTo],
  );

  /** 고른 별과 카드가 함께 보이도록 필요한 만큼만 옮긴다(이미 보이면 그대로) */
  const keepInView = useCallback(
    (st: Star) => {
      const el = root.current;
      if (!el) return;
      const { w, h, top, bottom: bot } = view();
      let s = cam.current.s;
      let { x: sx, y: sy } = toScreen(st.x, st.y);
      // 화면 밖이거나 너무 멀리서 보는 중이면(목록에서 고른 경우 등) 그 달을 읽기 좋은 배율로
      if (sx < 0 || sx > w || sy < top || sy > bot || lod.current === "far") {
        s = Math.max(s, baseScale());
        const c = centerOn(st.x, st.y, s);
        sx = st.x * s + c.x;
        sy = st.y * s + c.y;
      }
      let dx = 0;
      let dy = 0;
      const { w: cw, h: ch } = cardSize.current;
      if (w >= NARROW) {
        const rightOk = sx + GAP + cw <= w - EDGE;
        const leftOk = sx - GAP - cw >= EDGE;
        if (!rightOk && !leftOk) {
          const toRight = w - EDGE - cw - GAP - sx; // 왼쪽으로 옮겨 오른쪽에 카드
          const toLeft = EDGE + cw + GAP - sx; // 오른쪽으로 옮겨 왼쪽에 카드
          dx = Math.abs(toRight) < Math.abs(toLeft) ? toRight : toLeft;
        }
        if (sy < top + 32) dy = top + 32 - sy;
        else if (sy > bot - 32) dy = bot - 32 - sy;
      } else {
        const sheetTop = h - ch - 12;
        if (sx < 32) dx = 32 - sx;
        else if (sx > w - 32) dx = w - 32 - sx;
        if (sy > sheetTop - 64) dy = sheetTop - 64 - sy; // 별 아래 이름까지 패널 위에
        else if (sy < top + 32) dy = top + 32 - sy;
      }
      const target = { x: st.x * -s + sx + dx, y: st.y * -s + sy + dy, s };
      if (Math.abs(target.x - cam.current.x) + Math.abs(target.y - cam.current.y) + Math.abs(target.s - cam.current.s) * 100 < 1) return null;
      flyTo(target);
      return bound(target);
    },
    [baseScale, bound, centerOn, flyTo, toScreen, view],
  );
  /**
   * 데스크톱 카드 자리 고르기(열 때 한 번): 별 오른쪽 · 왼쪽 × 가운데 · 위 · 아래 중에서
   * 고른 별을 가리지 않고 다른 별을 가장 적게 가리는 자리. 정한 뒤에는 별을 기준으로 같은 자리를 지킨다(움직여도 튀지 않게)
   */
  const choosePlace = useCallback(
    (st: Star, c: Cam) => {
      const { w, top, bottom: bot } = view();
      const { w: cw, h: ch } = cardSize.current;
      const sx = st.x * c.s + c.x;
      const sy = st.y * c.s + c.y;
      const others = map.stars.filter((o) => o.id !== st.id).map((o) => ({ x: o.x * c.s + c.x, y: o.y * c.s + c.y, k: o.major ? 3 : 1 }));
      const tops = [sy - Math.min(90, ch / 2), sy - ch + 36, sy - 36];
      let best = { dx: GAP, dy: tops[0]! - sy, score: Infinity };
      for (const l0 of [sx + GAP, sx - GAP - cw]) {
        for (const t0 of tops) {
          const l = clamp(l0, EDGE, w - EDGE - cw);
          const t = clamp(t0, top + 8, Math.max(top + 8, bot - ch - 8));
          if (sx > l - 14 && sx < l + cw + 14 && sy > t - 14 && sy < t + ch + 14) continue; // 고른 별을 가림
          const score = others.reduce((n, o) => n + (o.x > l - 12 && o.x < l + cw + 12 && o.y > t - 12 && o.y < t + ch + 12 ? o.k : 0), 0);
          if (score < best.score) best = { dx: l - sx, dy: t - sy, score };
        }
      }
      cardOff.current = { dx: best.dx, dy: best.dy };
    },
    [map.stars, view],
  );

  /* ── 별 고르기 · 닫기 ── */
  const close = useCallback(() => {
    const id = selectedRef.current;
    setSelected(null);
    if (id) starEls.current.get(id)?.focus({ preventScroll: true });
  }, []);
  const pickRef = useRef<(id: string) => void>(() => {});
  const revealRef = useRef<(id: string) => void>(() => {});
  useEffect(() => {
    pickRef.current = (id) => {
      if (dragged.current) return;
      if (selectedRef.current === id) close();
      else setSelected(id);
    };
    revealRef.current = (id) => {
      // 키보드로 별에 들어가면 화면 밖 · 조작 줄 아래일 때만 보이게 옮긴다(확대하지 않음)
      const st = starById.get(id);
      const el = root.current;
      if (!st || !el || selectedRef.current) return;
      const { w, top, bottom: bot } = view();
      const sp = toScreen(st.x, st.y);
      const dx = sp.x < 60 ? 60 - sp.x : sp.x > w - 60 ? w - 60 - sp.x : 0;
      const dy = sp.y < top + 40 ? top + 40 - sp.y : sp.y > bot - 40 ? bot - 40 - sp.y : 0;
      if (dx || dy) flyTo({ ...cam.current, x: cam.current.x + dx, y: cam.current.y + dy });
    };
  });
  const onPick = useCallback((id: string) => pickRef.current(id), []);
  const onReveal = useCallback((id: string) => revealRef.current(id), []);
  const register = useCallback((id: string, el: HTMLButtonElement | null) => {
    if (el) starEls.current.set(id, el);
    else starEls.current.delete(id);
  }, []);
  const pickFromList = useCallback((id: string) => {
    setListOpen(false);
    setSelected(id);
  }, []);
  const closeList = useCallback(() => setListOpen(false), []);

  // 고른 별이 바뀌면(그림 전에): 카드 크기를 재고, 필요하면 최소 이동, 카드 · 연결선 자리 잡기
  useLayoutEffect(() => {
    const el = root.current;
    const prev = prevSelected.current;
    prevSelected.current = selected;
    selectedRef.current = selected;
    if (!el) return;
    if (!selected) {
      arrange();
      return;
    }
    const st = starById.get(selected);
    if (!st) return;
    // 다른 별로 바꿀 때만 카드가 새 자리로 짧게 미끄러진다
    if (card.current) {
      cardSize.current = { w: card.current.offsetWidth, h: card.current.offsetHeight };
      if (prev && !reducedMotion()) {
        card.current.dataset.swap = "";
        window.setTimeout(() => card.current?.removeAttribute("data-swap"), 220);
      }
    }
    const moved = keepInView(st);
    choosePlace(st, moved ?? cam.current);
    paint();
    if (!moved) arrange();
    if (!prev) card.current?.querySelector<HTMLElement>("[data-close]")?.focus({ preventScroll: true });
  }, [arrange, choosePlace, keepInView, paint, selected, starById]);
  // 카드 크기가 바뀌면(사진 · 글 길이) 자리 다시
  useEffect(() => {
    const el = card.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      cardSize.current = { w: el.offsetWidth, h: el.offsetHeight };
      paint();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [current, paint]);

  /* ── 처음: 배경 그림 · 시작 자리(이번 달 둘레) · 입장 연출 종류 · 스크롤 잠금 ── */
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
    const measure = () => {
      const r = ruler.current;
      const b = bottom.current;
      vp.current = { w: el.clientWidth, h: el.clientHeight };
      inset.current = { top: r ? r.offsetTop + r.offsetHeight + 8 : 120, bottom: b ? Math.min(160, el.clientHeight - b.offsetTop) : 100 };
      for (const t of termEls.current.values()) sizes.current.set(t, { w: t.offsetWidth, h: t.offsetHeight });
    };
    measure();
    // 시작 자리: 이번 달(없으면 가장 가까운 지난 달)이 보이고, 그 앞 달도 함께
    const now = monthNo(thisMonthKST());
    const sorted = months;
    const start = [...sorted].reverse().find((c) => monthNo(c.month) <= now) ?? sorted[sorted.length - 1];
    if (start) {
      const s = baseScale();
      const isLast = start === sorted[sorted.length - 1];
      const cx = el.clientWidth < NARROW || !isLast ? start.x : start.x - MAP.monthWidth * 0.5;
      aim(centerOn(cx, clusterInfo.get(start.key)?.cy ?? start.y, s), true);
    } else aim(centerOn(map.width / 2, map.height / 2, 1), true);
    el.setAttribute("data-ready", "");
    // 글꼴이 늦게 오면 글자 크기를 다시 재고 정리
    document.fonts?.ready.then(() => {
      sizes.current.clear();
      measure();
      paint();
      arrange();
    });
    const onResize = () => {
      measure();
      laidS.current = 0;
      aim(goal.current, true);
    };
    window.addEventListener("resize", onResize);
    // overflow: clip을 모르는 브라우저: 초점 이동으로 판이 스크롤되면 바로 되돌린다
    const unscroll = (e: Event) => {
      const t = e.target as HTMLElement;
      if (t !== el && (!el.contains(t) || t.closest("[data-ui]"))) return; // 카드 · 목록 안 스크롤은 그대로
      if (t.scrollLeft || t.scrollTop) {
        t.scrollLeft = 0;
        t.scrollTop = 0;
      }
    };
    el.addEventListener("scroll", unscroll, true);
    return () => {
      el.removeEventListener("scroll", unscroll, true);
      html.style.overflow = prev;
      hidden.forEach((node) => (node.inert = false));
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(frame.current);
      window.clearTimeout(restTimer.current);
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
        setMoving(true);
        aim({ ...goal.current, x: goal.current.x + dx, y: goal.current.y + dy }, true, false);
      } else if (pointers.size === 2) {
        dragged.current = true;
        const [a, b] = [...pointers.values()];
        const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
        const rect = el.getBoundingClientRect();
        const mx = (a!.x + b!.x) / 2 - rect.left;
        const my = (a!.y + b!.y) / 2 - rect.top;
        if (pinch.dist > 0) {
          setMoving(true);
          zoomAt(mx, my, (pinch.s * (dist / pinch.dist)) / goal.current.s, true, false);
        }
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
      const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? vp.current.w * 0.8 : 1;
      // 휠 한 칸이 너무 멀리 가지 않게 한 번에 최대 화면의 1/3
      const cap = vp.current.w / 3;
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
  }, [aim, kick, onRest, setMoving, zoomAt]);

  /* ── 아래 탐색: 이전 · 다음 달, 기수, 전체 보기, 확대 ── */
  // 이전 · 다음 달: 활동이 있는 달로 건너뛴다
  const prevMonth = here ? [...months].reverse().find((c) => c.x < here.x - 1) : undefined;
  const nextMonth = here ? months.find((c) => c.x > here.x + 1) : undefined;
  // 기수: 그 기수 첫 달이 화면 왼쪽에 오도록(그 뒤 달들이 이어서 보이게)
  const goTerm = (term: number) => {
    const first = months.find((c) => c.term === term);
    if (!first) return;
    const { top, bottom: bot } = view();
    const base = baseScale();
    const s = cam.current.s < base * 0.8 ? base : cam.current.s;
    flyTo({ x: EDGE + 8 - (first.x - MAP.monthWidth / 2) * s, y: (top + bot) / 2 - (clusterInfo.get(first.key)?.cy ?? first.y) * s, s });
  };
  const zoomBy = (factor: number) => {
    const el = root.current;
    if (el) zoomAt(el.clientWidth / 2, (inset.current.top + el.clientHeight - inset.current.bottom) / 2, factor);
  };
  const toggleAll = () => {
    if (overview) {
      // 전체 보기 전에 보던 자리로(없으면 가운데 달)
      if (beforeAll.current) flyTo(beforeAll.current);
      else {
        const c = (here && months.find((m) => m.key === here.key)) ?? nextMonth ?? prevMonth;
        if (c) goMonth(c);
      }
      beforeAll.current = null;
      return;
    }
    beforeAll.current = { ...goal.current };
    const { min } = limits();
    flyTo(centerOn((box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2, min));
  };

  /* ── 키보드 ── */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (listOpen) setListOpen(false);
        else if (selectedRef.current) close();
        return;
      }
      const tag = (e.target as Element | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      const el = root.current;
      if (!el) return;
      const d = 140;
      const g = goal.current;
      if (e.key === "ArrowLeft") aim({ ...g, x: g.x + d });
      else if (e.key === "ArrowRight") aim({ ...g, x: g.x - d });
      else if (e.key === "ArrowUp") aim({ ...g, y: g.y + d });
      else if (e.key === "ArrowDown") aim({ ...g, y: g.y - d });
      else if (e.key === "+" || e.key === "=") zoomAt(el.clientWidth / 2, el.clientHeight / 2, 1.25);
      else if (e.key === "-") zoomAt(el.clientWidth / 2, el.clientHeight / 2, 1 / 1.25);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [aim, close, listOpen, zoomAt]);

  const lineFor = (id: string) => starById.get(id);
  const empty = map.stars.length === 0;
  const rich = !!current && (!!current.photoId || !!current.summary);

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
        if (dragged.current || !selectedRef.current) return;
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

      {/* 위: 나가기 · 캘린더 · 목록, 그 아래 기수 · 월 눈금(키보드 순서상 별보다 먼저) */}
      <div className={styles.veilTop} aria-hidden />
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
      <div ref={ruler} className={styles.ruler} aria-hidden>
        <div className={styles.termRow}>
          {map.zones.map((z) => (
            <span
              key={z.term}
              ref={(el) => {
                if (el) termEls.current.set(z.term, el);
                else termEls.current.delete(z.term);
              }}
              className={styles.termLabel}
              data-current={here?.term === z.term || undefined}
            >
              {z.term}기
            </span>
          ))}
        </div>
        <div className={styles.monthRow}>
          <div ref={tickTrack} className={styles.track}>
            {map.ticks.map((c, i) => {
              const n = monthNo(c.month);
              return (
                <span
                  key={c.key}
                  ref={(el) => {
                    if (el) monthEls.current.set(c.key, el);
                    else monthEls.current.delete(c.key);
                  }}
                  className={styles.monthTick}
                  data-m2={n % 2 === 0 || undefined}
                  data-m3={n % 3 === 0 || undefined}
                  data-m6={n % 6 === 0 || undefined}
                  data-empty={c.empty || undefined}
                  data-dup={map.ticks[i - 1]?.month === c.month || undefined}
                  data-current={here?.key === c.key || undefined}
                >
                  {yearMonth(c.month)}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* 지도 층(배율로 늘어남): 별자리 뒤 어둠(글자 읽을 자리) · 연결선 */}
      <div ref={world} className={styles.world} style={{ width: map.width, height: map.height }} aria-hidden>
        {map.clusters.map((c) => {
          const info = clusterInfo.get(c.key);
          if (!info) return null;
          return <div key={c.key} className={styles.clear} style={{ left: c.x - info.rx, top: info.cy - info.ry, width: info.rx * 2, height: info.ry * 2 }} />;
        })}
        <svg className={styles.lines} width={map.width} height={map.height}>
          {map.lines.map((l) => {
            const a = lineFor(l.from);
            const b = lineFor(l.to);
            if (!a || !b) return null;
            return <line key={`${l.from}-${l.to}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} vectorEffect="non-scaling-stroke" />;
          })}
        </svg>
      </div>

      {/* 표시 층(화면 고정 크기): 별 · 이름 */}
      <div className={styles.marks}>
        <div ref={track} className={styles.track}>
          {map.stars.map((s) => (
            <StarButton key={s.id} star={s} selected={selected === s.id} register={register} onPick={onPick} onReveal={onReveal} />
          ))}
        </div>
        <div ref={link} className={styles.link} aria-hidden />
      </div>

      {/* 아래: 지금 위치 · 월 이동 · 기수 · 전체 보기 · 확대 */}
      <div className={styles.veilBottom} aria-hidden />
      <div ref={bottom} className={styles.bottom} data-ui data-bar>
        <div className={styles.monthNav}>
          <button type="button" onClick={() => prevMonth && goMonth(prevMonth)} disabled={!prevMonth}>
            이전 달
          </button>
          <p className={styles.here} aria-live="polite">
            {here ? (
              <>
                <b>{here.term}기</b> {yearMonth(here.month)}
              </>
            ) : null}
          </p>
          <button type="button" onClick={() => nextMonth && goMonth(nextMonth)} disabled={!nextMonth}>
            다음 달
          </button>
        </div>
        <nav className={styles.terms} aria-label="기수로 이동">
          {map.zones.map((z) => (
            <button key={z.term} type="button" aria-current={here?.term === z.term ? "true" : undefined} onClick={() => goTerm(z.term)}>
              {z.term}기
            </button>
          ))}
          <button type="button" className={styles.all} onClick={toggleAll}>
            {overview ? "가까이 보기" : "전체 보기"}
          </button>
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

      {/* 별 카드: 사진 · 설명이 있으면 사진 한 장과 간단한 정보, 제목 · 날짜만 있으면 작은 팝업 */}
      {current && (
        <article ref={card} className={styles.card} data-size={rich ? "rich" : "compact"} role="dialog" aria-modal="false" aria-labelledby="cosmos-card-title" data-ui>
          <div className={styles.cardInner} key={current.id}>
            {current.photoId && (
              // eslint-disable-next-line @next/next/no-img-element -- 드라이브 사진은 /api/img 경로로만(규칙 11), 작은 카드 한 장이라 next/image 최적화 불필요
              <img className={styles.photo} src={`/api/img/${current.photoId}?w=640`} alt={`${current.title} 활동 사진`} />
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
                toParagraphs(current.summary).map((para, i) => (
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
                <button type="button" className={styles.close} onClick={close} data-close>
                  닫기
                </button>
              </div>
            </div>
          </div>
        </article>
      )}

      <CosmosList open={listOpen} stars={map.stars} zones={map.zones} onClose={closeList} onPick={pickFromList} />
    </div>
  );
}
