"use client";
// SCR-P05 로드맵 우주 지도 (FN-P12a, 2026-11-06). 활동 아카이브처럼 화면 전체를 쓰는 몰입 화면.
// 기수 = 한 줄, 월 = 별자리(한 칸), 활동 = 별. 별자리 안 자리는 lib/star-map.ts(서버), 칸 배치는 화면 비율에 맞춰 여기서(layoutGrid).
// 두 가지 보기:
//   전체 구도(처음): 모든 기수의 별자리가 한 화면에. 기수 이름 · 별자리를 누르거나 스크롤하면 월별 탐색으로.
//   월별 탐색: 스크롤 · 스와이프 · 방향키 한 번에 한 달씩, 그 달 별자리가 가운데에 붙는다(옆 달은 가장자리에 살짝).
//     트랙패드 관성은 한 동작으로 묶어 한 달만 넘긴다. 이동 중에 다시 조작하면 지금 자리에서 바로 다음 이동을 시작한다.
// 활동 정보: 별에 마우스를 잠깐 올리면(또는 키보드 초점) 별에서 작은 사각형이 펼쳐지며 카드가 열린다. 우주는 움직이지 않고
//   가장자리에서는 펼쳐지는 방향만 바꾼다. 휴대폰은 탭하면 열리고 바깥을 누르면 닫힌다.
// 글자: 멀리서는 큰 별(주요 행사) 이름만, 가까워질수록 중간 · 작은 별 이름까지. 겹치면 큰 별 우선. 올리거나 초점이 가면 늘 보인다.
// 별 · 글자는 화면 고정 크기 층에서 위치만 옮긴다(배율을 바꿔 다시 계산하지 않음). 배경은 그려 둔 타일을 transform으로만 옮긴다.
import Link from "next/link";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { toParagraphs } from "@/lib/format";
import { compareByMonth, formatRoadmapRange, type RoadmapItem, type RoadmapKind } from "@/lib/schemas/roadmap";
import { bestCols, hash01, layoutGrid, MAP, type PlacedStar, type StarInput, type StarMap } from "@/lib/star-map";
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
type Place = "below" | "above" | "right" | "left" | "hide";
type Mode = "overview" | "month";

const SEEN_KEY = "hihigh-cosmos-seen";
const NARROW = 760;
const EDGE = 12;
const OPEN_DELAY = 170; // 지나가는 별마다 카드가 번쩍이지 않게: 잠깐 머물러야 열림
const SWITCH_DELAY = 110; // 카드가 열린 상태에서 다른 별로 옮길 때
const CLOSE_DELAY = 260; // 별 · 카드를 벗어난 뒤 접히기까지 여유
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const yearMonth = (ym: string) => `${ym.slice(0, 4)}.${ym.slice(5, 7)}`;
const spokenMonth = (ym: string) => `${ym.slice(0, 4)}년 ${Number(ym.slice(5, 7))}월`;
const fullDate = (s: { start: string; end: string | null }) => `${s.start.slice(0, 4)}. ${formatRoadmapRange(s.start, s.end)}`;
const hit = (a: Rect, b: Rect, pad = 4) => a.l < b.r + pad && a.r > b.l - pad && a.t < b.b + pad && a.b > b.t - pad;
const isMouse = (e: { pointerType: string }) => e.pointerType === "mouse" || e.pointerType === "pen";
/** 반복 타일 층 위치: 0 ~ -T 사이로 접는다 */
const wrap = (v: number, t: number) => ((((v % t) + t) % t) - t).toFixed(1);

/* ── 별 하나(올림 · 초점 · 고름이 바뀌면 바뀐 별만 다시 그린다) ── */
type StarHandlers = {
  register: (id: string, el: HTMLButtonElement | null) => void;
  enter: (id: string, e: React.PointerEvent) => void;
  leave: (id: string, e: React.PointerEvent) => void;
  focus: (id: string) => void;
  blur: (id: string, e: React.FocusEvent) => void;
  press: (id: string) => void;
  key: (id: string, e: React.KeyboardEvent) => void;
};
const StarButton = memo(function StarButton({ star: s, active, on }: { star: Star; active: boolean; on: StarHandlers }) {
  const ref = useCallback((el: HTMLButtonElement | null) => on.register(s.id, el), [on, s.id]);
  return (
    <button
      ref={ref}
      type="button"
      data-star={s.id}
      className={styles.star}
      data-tier={s.tier}
      data-status={s.status}
      data-active={active || undefined}
      aria-label={`${s.title}, ${fullDate(s)}, ${s.kind}, ${s.status === "upcoming" ? "예정 활동" : "지난 활동"}`}
      aria-describedby={active ? "cosmos-card" : undefined}
      style={
        {
          "--k": `${Math.min(s.order * 40, 600)}ms`,
          "--tw": `${(5 + hash01(s.id, 5) * 6).toFixed(2)}s`, // 밝기 주기 5 ~ 11초
          "--tw2": `${(3.4 + hash01(s.id, 7) * 4).toFixed(2)}s`, // 광채 주기(밝기와 어긋나게)
          "--td": `${(-hash01(s.id, 6) * 11).toFixed(2)}s`,
        } as React.CSSProperties
      }
      onPointerEnter={(e) => on.enter(s.id, e)}
      onPointerLeave={(e) => on.leave(s.id, e)}
      onFocus={() => on.focus(s.id)}
      onBlur={(e) => on.blur(s.id, e)}
      onKeyDown={(e) => on.key(s.id, e)}
      onClick={(e) => {
        e.stopPropagation();
        on.press(s.id);
      }}
    >
      {/* 별빛: 전체가 천천히 어두워졌다 밝아지고(.body), 광채는 다른 주기로 살짝 커졌다 작아진다(.halo) */}
      <i className={styles.body} aria-hidden>
        <i className={styles.halo}>{s.tier === 1 && <i className={styles.flare} />}</i>
        <i className={styles.dot} />
      </i>
      <span className={styles.name} data-name aria-hidden>
        {s.title}
      </span>
    </button>
  );
});

/* ── 목록(활동명 · 날짜로 빠르게 찾기). 지도 상태가 바뀌어도 다시 그리지 않는다 ── */
type ListProps = { open: boolean; stars: Star[]; terms: StarMap["terms"]; onClose: () => void; onPick: (id: string) => void };
const CosmosList = memo(function CosmosList({ open, stars, terms, onClose, onPick }: ListProps) {
  const [mode, setMode] = useState<"term" | "month">("term");
  const byTerm = useMemo(
    () =>
      terms.map((t) => {
        const own = stars.filter((s) => s.term === t.term);
        return { term: t.term, months: [...new Set(own.map((s) => s.month))].map((month) => ({ month, stars: own.filter((s) => s.month === month) })) };
      }),
    [stars, terms],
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
        byTerm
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
  const track = useRef<HTMLDivElement>(null);
  const topBar = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLElement>(null);
  const cam = useRef<Cam>({ x: 0, y: 0, s: 0.3 });
  const flight = useRef<Flight | null>(null);
  const frame = useRef(0);
  const restTimer = useRef(0);
  const vp = useRef({ w: 1440, h: 900, top: 64, bottom: 28 }); // 화면 크기 · 위아래 여백(처음 · 크기 바뀔 때만 잼)
  const starEls = useRef(new Map<string, HTMLButtonElement>());
  const captionEls = useRef(new Map<string, HTMLElement>());
  const termEls = useRef(new Map<number, HTMLElement>());
  const sizes = useRef(new Map<HTMLElement, { w: number; h: number }>()); // 글자 크기(화면 고정이라 한 번만 잼)
  const places = useRef(new Map<HTMLElement, Place>());
  const para = useRef({ x: 0, y: 0, fx: 0, fy: 0, nx: 0, ny: 0, bx: 0 }); // 배경 시차 누적
  const laid = useRef(""); // 별 · 글자 자리를 마지막으로 잡은 배율 · 배치
  const lod = useRef("");
  const moving = useRef(false);
  const modeRef = useRef<Mode>("overview");
  const idx = useRef(0); // 월별 탐색: 지금 별자리(map.clusters 순서)
  const zoomK = useRef(1); // 월별 탐색 기본 배율에 곱하는 확대
  const ready = useRef(false);
  const dragging = useRef(false);
  const dragged = useRef(false);
  // 카드
  const activeRef = useRef<string | null>(null);
  const pinned = useRef(false); // 클릭 · 탭 · Enter로 연 카드는 바깥을 누를 때까지
  const openTimer = useRef(0);
  const closeTimer = useRef(0);
  const cardDir = useRef({ h: "r" as "r" | "l", v: "d" as "d" | "u" });
  const cardSize = useRef({ w: 240, h: 160 });
  const pointerKind = useRef("mouse");

  const [cols, setCols] = useState(6); // 서버 그림과 같게 시작, 화면을 잰 뒤 맞춘다
  const [mode, setMode] = useState<Mode>("overview");
  const [active, setActive] = useState<{ id: string; closing: boolean } | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [announce, setAnnounce] = useState("");

  const grid = useMemo(() => layoutGrid(map, cols), [map, cols]);
  const starById = useMemo(() => new Map(map.stars.map((s) => [s.id, s])), [map.stars]);
  const pos = useMemo(
    () =>
      new Map(
        map.stars.map((s) => {
          const c = grid.cells.get(s.cluster) ?? { x: 0, y: 0 };
          return [s.id, { x: c.x + s.lx, y: c.y + s.ly }];
        }),
      ),
    [grid, map.stars],
  );
  // 별자리마다: 가운데 · 별 뒤 어둠 크기 · 이름표 자리(가장 위 별 위)
  const clusterInfo = useMemo(
    () =>
      map.clusters.map((c) => {
        const cell = grid.cells.get(c.key) ?? { x: 0, y: 0 };
        const own = map.stars.filter((s) => s.cluster === c.key);
        const xs = own.map((s) => s.lx);
        const ys = own.map((s) => s.ly);
        const top = Math.min(...ys);
        return {
          ...c,
          x: cell.x,
          y: cell.y,
          cx: cell.x + (Math.min(...xs) + Math.max(...xs)) / 2,
          cy: cell.y + (top + Math.max(...ys)) / 2,
          rx: (Math.max(...xs) - Math.min(...xs)) / 2 + 120,
          ry: (Math.max(...ys) - top) / 2 + 110,
          capY: cell.y + top - 54,
        };
      }),
    [grid, map.clusters, map.stars],
  );
  const clusterOrder = useMemo(() => new Map(map.clusters.map((c, i) => [c.key, i])), [map.clusters]);
  const current = active ? starById.get(active.id) : undefined;

  /* ── 카메라 ── */
  const overviewCam = useCallback((): Cam => {
    const { w, h, top, bottom } = vp.current;
    const s = Math.min((w - 2 * 24) / grid.width, (h - top - bottom) / grid.height);
    return { x: (w - grid.width * s) / 2, y: top + (h - top - bottom - grid.height * s) / 2, s };
  }, [grid]);
  /** 월별 탐색 기본 배율: 데스크톱은 별자리가 화면 절반쯤(옆 달이 가장자리에 살짝), 휴대폰은 한 달이 가로에 꽉 */
  const monthScale = useCallback(() => {
    const { w, h, top, bottom } = vp.current;
    const byW = w < NARROW ? (w * 0.92) / (MAP.cellW * 0.86) : (w * 0.5) / MAP.cellW;
    return Math.min(byW, ((h - top - bottom) * 0.92) / MAP.cellH);
  }, []);
  const monthCam = useCallback(
    (i: number, k = zoomK.current): Cam => {
      const c = clusterInfo[i];
      const { w, h, top, bottom } = vp.current;
      const s = monthScale() * k;
      if (!c) return overviewCam();
      return { x: w / 2 - c.cx * s, y: (top + h - bottom) / 2 - c.cy * s, s };
    },
    [clusterInfo, monthScale, overviewCam],
  );

  const placeCard = useCallback(() => {
    const el = card.current;
    const id = activeRef.current;
    const p = id ? pos.get(id) : undefined;
    if (!el || !p) return;
    const { x, y, s } = cam.current;
    const { w, h, top } = vp.current;
    const sx = p.x * s + x;
    const sy = p.y * s + y;
    const { w: cw, h: ch } = cardSize.current;
    const l = cardDir.current.h === "r" ? sx + 14 : sx - 14 - cw;
    const t = cardDir.current.v === "d" ? sy - 18 : sy + 18 - ch;
    el.style.translate = `${clamp(l, EDGE, w - EDGE - cw).toFixed(1)}px ${clamp(t, top + 4, h - EDGE - ch).toFixed(1)}px`;
  }, [pos]);

  const paint = useCallback(() => {
    const el = root.current;
    if (!el) return;
    const { x, y, s } = cam.current;
    if (world.current) world.current.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${s.toFixed(4)})`;
    // 시차(누적): 먼 별은 아주 조금, 은하 띠는 조금, 가까운 별은 조금 더(배경은 다시 그리지 않고 옮기기만)
    const p = para.current;
    const dx = x - p.x;
    const dy = y - p.y;
    p.x = x;
    p.y = y;
    p.fx += dx * 0.03;
    p.fy += dy * 0.03;
    p.nx += dx * 0.18;
    p.ny += dy * 0.18;
    p.bx += dx * 0.1;
    if (far.current) far.current.style.transform = `translate3d(${wrap(p.fx, 1024)}px, ${wrap(p.fy, 1024)}px, 0)`;
    if (near.current) near.current.style.transform = `translate3d(${wrap(p.nx, 1400)}px, ${wrap(p.ny, 1400)}px, 0)`;
    if (band.current) band.current.style.transform = `translate3d(${wrap(p.bx, 2400)}px, ${(Math.sin(p.ny / 900) * 120).toFixed(1)}px, 0)`;
    // 별 · 글자: 배율이나 배치가 바뀔 때만 하나하나 자리를 잡고, 옮기기만 할 때는 감싼 층 하나만 움직인다
    const key = `${s.toFixed(5)}|${grid.cols}`;
    if (key !== laid.current) {
      laid.current = key;
      for (const st of map.stars) {
        const b = starEls.current.get(st.id);
        const q = pos.get(st.id);
        if (b && q) b.style.translate = `${(q.x * s).toFixed(1)}px ${(q.y * s).toFixed(1)}px`;
      }
      for (const c of clusterInfo) {
        const n = captionEls.current.get(c.key);
        if (n) n.style.translate = `${(c.cx * s).toFixed(1)}px ${(c.capY * s).toFixed(1)}px`;
      }
      for (const [term, at] of grid.termAt) {
        const n = termEls.current.get(term);
        if (n) n.style.translate = `${(at.x * s).toFixed(1)}px ${(at.y * s).toFixed(1)}px`;
      }
    }
    if (track.current) track.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    // 멀리 · 중간 · 가까이(글자 단계)
    const base = monthScale();
    const level = s < base * 0.6 ? "far" : s < base * 1.3 ? "mid" : "near";
    if (level !== lod.current) {
      lod.current = level;
      el.dataset.lod = level;
    }
    if (activeRef.current) placeCard();
  }, [clusterInfo, grid, map.stars, monthScale, placeCard, pos]);

  /* ── 겹치는 이름 정리(멈췄을 때): 큰 별부터 아래 → 위 → 오른쪽 → 왼쪽에 놓아 보고, 안 되면 감춘다 ── */
  const arrange = useCallback(() => {
    const el = root.current;
    if (!el) return;
    const { w, h, top } = vp.current;
    const { x, y, s } = cam.current;
    const level = lod.current;
    const kept: Rect[] = [{ l: 0, t: 0, r: w, b: top }];
    const measure = (n: HTMLElement) => {
      let z = sizes.current.get(n);
      if (!z) {
        z = { w: n.offsetWidth, h: n.offsetHeight };
        sizes.current.set(n, z);
      }
      return z;
    };
    // 기수 · 별자리 이름표가 먼저 자리를 차지한다(그 단계에서 보일 때만)
    const labels = level === "far" ? [...termEls.current.values()] : [...captionEls.current.values()];
    for (const n of labels) {
      const r = n.getBoundingClientRect();
      if (r.width && r.right > 0 && r.left < w && r.bottom > 0 && r.top < h) kept.push({ l: r.left, t: r.top, r: r.right, b: r.bottom });
    }
    const dots: Rect[] = [];
    const visible: { st: Star; x: number; y: number }[] = [];
    for (const st of map.stars) {
      const q = pos.get(st.id)!;
      const sx = q.x * s + x;
      const sy = q.y * s + y;
      // 옆 달까지 미리 정리해 둔다(넘어오는 동안 이름이 겹쳐 보이지 않게)
      if (sx < -w || sx > 2 * w || sy < -h || sy > 2 * h) continue;
      const d = st.tier === 1 ? 8 : 6;
      dots.push({ l: sx - d, t: sy - d, r: sx + d, b: sy + d });
      visible.push({ st, x: sx, y: sy });
    }
    // 이 단계에서 이름이 보이는 별만, 큰 별 → 예정 → 날짜순
    const shownTier = level === "far" ? 1 : level === "mid" ? 2 : 3;
    const order = visible.filter((v) => v.st.tier <= shownTier).sort((a, b) => a.st.tier - b.st.tier || Number(b.st.status === "upcoming") - Number(a.st.status === "upcoming"));
    const done = new Set<string>();
    for (const v of order) {
      done.add(v.st.id);
      const name = starEls.current.get(v.st.id)?.querySelector<HTMLElement>("[data-name]");
      if (!name) continue;
      const { w: nw, h: nh } = measure(name);
      const g = v.st.tier === 1 ? 17 : 14;
      const cands: [Place, Rect][] = [
        ["below", { l: v.x - nw / 2, t: v.y + g, r: v.x + nw / 2, b: v.y + g + nh }],
        ["above", { l: v.x - nw / 2, t: v.y - g - nh, r: v.x + nw / 2, b: v.y - g }],
        ["right", { l: v.x + g, t: v.y - nh / 2, r: v.x + g + nw, b: v.y + nh / 2 }],
        ["left", { l: v.x - g - nw, t: v.y - nh / 2, r: v.x - g, b: v.y + nh / 2 }],
      ];
      let choice: Place = "hide";
      for (const [place, r] of cands) {
        const inView = v.x > 0 && v.x < w && v.y > 0 && v.y < h;
        if (inView && (r.l < 4 || r.r > w - 4 || r.b > h - 4)) continue;
        if (kept.some((k) => hit(r, k, 5)) || dots.some((d) => hit(r, d, 1) && !(d.l < v.x && d.r > v.x && d.t < v.y && d.b > v.y))) continue;
        choice = place;
        kept.push(r);
        break;
      }
      if (places.current.get(name) !== choice) {
        places.current.set(name, choice);
        name.dataset.place = choice;
      }
    }
    // 나머지(화면 밖 · 아직 이름이 안 보이는 단계)는 기본 자리로: 올리거나 초점이 가면 그 자리에 보인다
    for (const st of map.stars) {
      if (done.has(st.id)) continue;
      const name = starEls.current.get(st.id)?.querySelector<HTMLElement>("[data-name]");
      if (name && places.current.get(name) !== "below") {
        places.current.set(name, "below");
        name.dataset.place = "below";
      }
    }
  }, [map.stars, pos]);

  /** 움직이는 중인지만 기억한다(반짝임은 멈추지 않음: 멈추고 다시 켜는 것 자체가 별 전체 스타일 계산이라 이동마다 두 번 27ms씩 들었음 · CPU 4배 느림) */
  const setMoving = useCallback((on: boolean) => {
    moving.current = on;
  }, []);
  const onRest = useCallback(() => {
    window.clearTimeout(restTimer.current);
    restTimer.current = window.setTimeout(() => {
      if (frame.current || dragging.current) return;
      setMoving(false);
      arrange();
    }, 60);
  }, [arrange, setMoving]);

  // 프레임 함수는 ref로 부른다(자기 자신을 다음 프레임에 다시 부르기 위해)
  const tickRef = useRef<(now: number) => void>(() => {});
  const step = useCallback((now: number) => tickRef.current(now), []);
  const tick = useCallback(
    (now: number) => {
      frame.current = 0;
      const f = flight.current;
      if (f) {
        const t = Math.min(1, (now - f.t0) / f.ms);
        const k = easeOut(t);
        cam.current = { x: f.from.x + (f.to.x - f.from.x) * k, y: f.from.y + (f.to.y - f.from.y) * k, s: f.from.s + (f.to.s - f.from.s) * k };
        if (t >= 1) flight.current = null;
      }
      paint();
      if (flight.current) frame.current = requestAnimationFrame(step);
      else onRest();
    },
    [onRest, paint, step],
  );
  useEffect(() => {
    tickRef.current = tick;
  }, [tick]);
  /** 다른 자리로: 거리에 맞춘 짧은 시간. 이동 중에 또 부르면 지금 자리에서 새로 출발(쌓이지 않고 기다리지 않음) */
  const flyTo = useCallback(
    (to: Cam, immediate = false) => {
      const from = { ...cam.current };
      const dist = Math.hypot(to.x - from.x, to.y - from.y) + Math.abs(Math.log(to.s / from.s)) * 500;
      if (immediate || reducedMotion() || dist < 0.5) {
        flight.current = null;
        cam.current = to;
        paint();
        onRest();
        return;
      }
      flight.current = { from, to, t0: performance.now(), ms: clamp(240 + dist * 0.1, 300, 520) };
      setMoving(true);
      if (!frame.current) frame.current = requestAnimationFrame(step);
    },
    [onRest, paint, setMoving, step],
  );
  /** 손가락 · 두 손가락 확대처럼 바로 따라가는 이동 */
  const setCam = useCallback(
    (c: Cam) => {
      flight.current = null;
      cam.current = c;
      setMoving(true);
      paint();
    },
    [paint, setMoving],
  );

  /* ── 카드(마우스 올리기 · 초점 · 탭) ── */
  const closeCard = useCallback((instant = false) => {
    window.clearTimeout(openTimer.current);
    window.clearTimeout(closeTimer.current);
    pinned.current = false;
    if (!activeRef.current) return;
    if (instant || reducedMotion()) {
      activeRef.current = null;
      setActive(null);
      return;
    }
    setActive((a) => (a ? { ...a, closing: true } : a));
    closeTimer.current = window.setTimeout(() => {
      activeRef.current = null;
      setActive(null);
    }, 150);
  }, []);
  const openCard = useCallback((id: string, pin = false) => {
    window.clearTimeout(openTimer.current);
    window.clearTimeout(closeTimer.current);
    pinned.current = pin;
    activeRef.current = id;
    setActive((a) => (a?.id === id && !a.closing ? a : { id, closing: false }));
  }, []);
  const scheduleClose = useCallback(() => {
    window.clearTimeout(openTimer.current);
    if (pinned.current) return;
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => closeCard(), CLOSE_DELAY);
  }, [closeCard]);

  /* ── 보기 바꾸기 ── */
  const goMonth = useCallback(
    (i: number, immediate = false) => {
      const n = clamp(i, 0, clusterInfo.length - 1);
      const c = clusterInfo[n];
      if (!c) return;
      if (activeRef.current && !pinned.current) closeCard(true);
      if (modeRef.current !== "month") zoomK.current = 1;
      idx.current = n;
      modeRef.current = "month";
      setMode("month");
      setAnnounce(`${c.term}기 ${spokenMonth(c.month)}`);
      flyTo(monthCam(n), immediate);
    },
    [closeCard, clusterInfo, flyTo, monthCam],
  );
  const goOverview = useCallback(
    (immediate = false) => {
      closeCard(true);
      modeRef.current = "overview";
      setMode("overview");
      setAnnounce("전체 구도");
      flyTo(overviewCam(), immediate);
    },
    [closeCard, flyTo, overviewCam],
  );
  /** 화면 한 점에서 가장 가까운 별자리(그 칸 안일 때만) */
  const clusterAt = useCallback(
    (px: number, py: number) => {
      const { x, y, s } = cam.current;
      const wx = (px - x) / s;
      const wy = (py - y) / s;
      let best = -1;
      let bestD = Infinity;
      clusterInfo.forEach((c, i) => {
        if (Math.abs(wx - c.x) > MAP.cellW / 2 || Math.abs(wy - c.y) > MAP.cellH / 2 + 40) return;
        const d = Math.hypot(wx - c.cx, wy - c.cy);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      return best;
    },
    [clusterInfo],
  );
  /** 월별 탐색에서 확대한 만큼 둘러볼 수 있는 범위(그 달 칸 안) */
  const clampToMonth = useCallback(
    (c: Cam): Cam => {
      const home = monthCam(idx.current, c.s / monthScale());
      const roomX = Math.max(0, (MAP.cellW / 2) * c.s - vp.current.w * 0.3);
      const roomY = Math.max(0, (MAP.cellH / 2) * c.s - (vp.current.h - vp.current.top) * 0.3);
      return { s: c.s, x: clamp(c.x, home.x - roomX, home.x + roomX), y: clamp(c.y, home.y - roomY, home.y + roomY) };
    },
    [monthCam, monthScale],
  );
  const zoomTo = useCallback(
    (k: number, immediate = false) => {
      if (modeRef.current === "overview") return;
      if (k < 0.62) {
        zoomK.current = 1;
        goOverview(immediate);
        return;
      }
      zoomK.current = clamp(k, 0.75, 2.2);
      flyTo(monthCam(idx.current), immediate);
    },
    [flyTo, goOverview, monthCam],
  );

  /* ── 별에 붙는 이벤트(한 번 만든 묶음을 모든 별이 함께 쓴다) ── */
  const actRef = useRef<Omit<StarHandlers, "register">>({ enter: () => {}, leave: () => {}, focus: () => {}, blur: () => {}, press: () => {}, key: () => {} });
  useEffect(() => {
    actRef.current = {
      enter: (id, e) => {
        if (!isMouse(e)) return; // 터치는 탭으로
        if (flight.current || dragging.current) return; // 움직이는 중에 스쳐 가는 별은 무시
        window.clearTimeout(closeTimer.current);
        window.clearTimeout(openTimer.current);
        if (activeRef.current === id) {
          setActive((a) => (a?.closing ? { id, closing: false } : a));
          return;
        }
        if (pinned.current && activeRef.current) return;
        openTimer.current = window.setTimeout(() => openCard(id), activeRef.current ? SWITCH_DELAY : OPEN_DELAY);
      },
      leave: (_id, e) => {
        if (isMouse(e)) scheduleClose();
      },
      focus: (id) => {
        if (pointerKind.current !== "key") return; // 마우스로 누를 때 생기는 초점은 press가 맡는다
        const st = starById.get(id);
        if (!st) return;
        // 다른 달 별로 초점이 가면 그 달로 옮긴 뒤 연다
        const i = clusterOrder.get(st.cluster) ?? 0;
        if (modeRef.current === "month" && i !== idx.current) goMonth(i);
        openCard(id);
      },
      blur: (_id, e) => {
        if (pointerKind.current !== "key") return;
        if (card.current && e.relatedTarget instanceof Node && card.current.contains(e.relatedTarget)) return;
        if (!pinned.current) closeCard();
      },
      press: (id) => {
        if (dragged.current) return;
        const st = starById.get(id);
        if (!st) return;
        if (modeRef.current === "overview") {
          goMonth(clusterOrder.get(st.cluster) ?? 0);
          return;
        }
        // 월별 탐색: 누르면 그 카드를 고정(이미 고정된 같은 별을 다시 누르면 닫힘)
        if (activeRef.current === id && pinned.current) closeCard();
        else openCard(id, true);
      },
      key: (id, e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        // 카드 안 링크로 들어가기
        e.preventDefault();
        openCard(id, true);
        window.setTimeout(() => card.current?.querySelector<HTMLElement>("a")?.focus(), 30);
      },
    };
  });
  const handlers = useMemo<StarHandlers>(
    () => ({
      register: (id, el) => {
        if (el) starEls.current.set(id, el);
        else starEls.current.delete(id);
      },
      enter: (id, e) => actRef.current.enter(id, e),
      leave: (id, e) => actRef.current.leave(id, e),
      focus: (id) => actRef.current.focus(id),
      blur: (id, e) => actRef.current.blur(id, e),
      press: (id) => actRef.current.press(id),
      key: (id, e) => actRef.current.key(id, e),
    }),
    [],
  );

  // 카드가 열리면(그림 전에): 크기를 재고 펼칠 방향을 정한다(우주는 움직이지 않음)
  useLayoutEffect(() => {
    const el = card.current;
    if (!el || !active || active.closing) return;
    const p = pos.get(active.id);
    if (!p) return;
    cardSize.current = { w: el.offsetWidth, h: el.offsetHeight };
    const { x, y, s } = cam.current;
    const { w, h } = vp.current;
    const sx = p.x * s + x;
    const sy = p.y * s + y;
    const right = sx + 14 + cardSize.current.w <= w - EDGE;
    const left = sx - 14 - cardSize.current.w >= EDGE;
    const down = sy - 18 + cardSize.current.h <= h - EDGE;
    cardDir.current = { h: right || !left ? "r" : "l", v: down ? "d" : "u" };
    el.dataset.dir = cardDir.current.h + cardDir.current.v;
    placeCard();
  }, [active, placeCard, pos]);

  /* ── 처음: 배경 그림 · 화면 재기 · 입장 연출 종류 · 스크롤 잠금 ── */
  const measure = useCallback(() => {
    const el = root.current;
    if (!el) return;
    const t = topBar.current;
    vp.current = { w: el.clientWidth, h: el.clientHeight, top: t ? t.offsetTop + t.offsetHeight + 8 : 64, bottom: 28 };
    const { w, h, top, bottom } = vp.current;
    setCols(bestCols(map, w - 48, h - top - bottom));
  }, [map]);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    try {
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
    try {
      const p = readPalette(el);
      if (far.current) far.current.style.backgroundImage = `url(${farStars(p)})`;
      if (band.current) band.current.style.backgroundImage = `url(${galaxyBand(p)})`;
      if (near.current) near.current.style.backgroundImage = `url(${nearStars(p)})`;
    } catch (error) {
      console.warn("cosmos sky failed", error);
    }
    measure();
    document.fonts?.ready.then(() => {
      sizes.current.clear();
      arrange();
    });
    const onResize = () => {
      measure();
      laid.current = "";
      if (modeRef.current === "overview") flyTo(overviewCam(), true);
      else flyTo(monthCam(idx.current), true);
    };
    window.addEventListener("resize", onResize);
    // overflow: clip을 모르는 브라우저: 초점 이동으로 판이 스크롤되면 바로 되돌린다
    const unscroll = (e: Event) => {
      const t = e.target as HTMLElement;
      if (t !== el && (!el.contains(t) || t.closest("[data-ui]"))) return;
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
      window.clearTimeout(openTimer.current);
      window.clearTimeout(closeTimer.current);
    };
    // 처음 한 번만(크기가 바뀔 때의 처리는 onResize)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // 배치(칸 수)가 정해지거나 바뀌면 지금 보기 그대로 다시 맞춘다
  useLayoutEffect(() => {
    if (!root.current) return;
    laid.current = "";
    if (modeRef.current === "overview") flyTo(overviewCam(), true);
    else flyTo(monthCam(idx.current), true);
    if (!ready.current) {
      ready.current = true;
      root.current.setAttribute("data-ready", "");
    }
  }, [flyTo, grid, monthCam, overviewCam]);

  /* ── 스크롤 · 스와이프 · 끌기 · 두 손가락 확대 ── */
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const pointers = new Map<number, { x: number; y: number }>();
    let start = { x: 0, y: 0, t: 0, cam: cam.current };
    let pinch = { dist: 0, mx: 0, my: 0 };
    const wheel = { acc: 0, lastT: 0, lastMag: 0, locked: false, stepT: 0 };

    const onDown = (e: PointerEvent) => {
      pointerKind.current = e.pointerType;
      if ((e.target as Element).closest("[data-ui]")) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      dragged.current = false;
      if (pointers.size === 1) {
        // 잡는 순간 그 자리에 멈춘다
        if (flight.current) {
          flight.current = null;
          cancelAnimationFrame(frame.current);
          frame.current = 0;
        }
        start = { x: e.clientX, y: e.clientY, t: performance.now(), cam: { ...cam.current } };
      } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = { dist: Math.hypot(a!.x - b!.x, a!.y - b!.y), mx: (a!.x + b!.x) / 2, my: (a!.y + b!.y) / 2 };
      }
    };
    const onMove = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      p.x = e.clientX;
      p.y = e.clientY;
      if (pointers.size === 2) {
        dragged.current = true;
        dragging.current = true;
        const [a, b] = [...pointers.values()];
        const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
        if (pinch.dist <= 0) return;
        const c = cam.current;
        const s = c.s * (dist / pinch.dist);
        const mx = (a!.x + b!.x) / 2;
        const my = (a!.y + b!.y) / 2;
        // 손가락 사이 한 점을 붙잡은 채 확대 · 이동
        setCam({ s, x: mx - ((pinch.mx - c.x) / c.s) * s, y: my - ((pinch.my - c.y) / c.s) * s });
        pinch = { dist, mx, my };
        return;
      }
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (!dragged.current && Math.hypot(dx, dy) < 8) return;
      if (!dragged.current) {
        dragged.current = true;
        dragging.current = true;
        el.setPointerCapture?.(e.pointerId);
        if (activeRef.current && !pinned.current) closeCard(true);
      }
      if (modeRef.current === "overview") return; // 전체 구도는 고정(누르거나 스크롤해서 들어감)
      // 월별 탐색: 손가락을 따라 움직이고(확대 중이면 그 달 안을 둘러보기), 놓으면 한 달 넘기거나 제자리
      const c = { ...start.cam, x: start.cam.x + dx, y: start.cam.y + dy };
      setCam(zoomK.current > 1.15 ? clampToMonth(c) : c);
    };
    const onUp = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return;
      const wasPinch = pointers.size === 2;
      pointers.delete(e.pointerId);
      if (wasPinch) {
        // 두 손가락을 떼면: 월별 탐색은 확대 정도를 기억하고 다시 가운데로, 전체 구도에서 크게 벌렸으면 그 달로
        const base = monthScale();
        if (modeRef.current === "overview") {
          if (cam.current.s > overviewCam().s * 1.5) {
            const i = clusterAt(pinch.mx, pinch.my);
            zoomK.current = clamp(cam.current.s / base, 0.75, 2.2);
            const keep = zoomK.current;
            goMonth(i >= 0 ? i : 0);
            zoomK.current = keep;
            flyTo(monthCam(idx.current));
          } else goOverview();
        } else zoomTo(cam.current.s / base);
        // 남은 손가락으로 끌기를 이어 가지 않게
        pointers.clear();
        dragging.current = false;
        return;
      }
      if (pointers.size > 0) return;
      dragging.current = false;
      if (!dragged.current) {
        // 탭 · 클릭: 별은 별이 맡고, 빈 곳은 카드 닫기 → 전체 구도면 그 별자리로 · 월별이면 옆 달로
        if ((e.target as Element).closest("[data-star], [data-ui]")) return;
        if (activeRef.current) {
          closeCard();
          return;
        }
        const r = el.getBoundingClientRect();
        const i = clusterAt(e.clientX - r.left, e.clientY - r.top);
        if (i >= 0 && (modeRef.current === "overview" || i !== idx.current)) goMonth(i);
        return;
      }
      if (modeRef.current !== "month") return;
      if (zoomK.current > 1.15) {
        onRest();
        return;
      }
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      const d = Math.abs(dx) > Math.abs(dy) ? -dx : -dy; // 왼쪽 · 위로 밀면 다음 달
      const v = Math.abs(d) / Math.max(1, performance.now() - start.t);
      if (Math.abs(d) > 56 || (v > 0.35 && Math.abs(d) > 16)) goMonth(idx.current + Math.sign(d));
      else goMonth(idx.current);
    };
    const onWheel = (e: WheelEvent) => {
      if ((e.target as Element).closest("[data-ui]")) return; // 목록 · 카드 안 스크롤은 그대로
      e.preventDefault();
      const now = performance.now();
      const r = el.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) {
        // 트랙패드 두 손가락 확대
        const f = Math.exp(clamp(-e.deltaY, -50, 50) * 0.012);
        if (modeRef.current === "overview") {
          if (f > 1.02 && now - wheel.stepT > 400) {
            wheel.stepT = now;
            const i = clusterAt(e.clientX - r.left, e.clientY - r.top);
            goMonth(i >= 0 ? i : 0);
          }
          return;
        }
        zoomTo(zoomK.current * f, true);
        return;
      }
      const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? vp.current.h : 1;
      const d = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * unit;
      const mag = Math.abs(d);
      // 한 동작(관성 포함)은 한 달만: 잠깐 멈추거나(140ms) 관성이 줄다가 다시 세게 밀 때만 다음 동작으로 본다
      if (now - wheel.lastT > 140) {
        wheel.locked = false;
        wheel.acc = 0;
      } else if (wheel.locked && now - wheel.stepT > 160 && mag > Math.max(16, wheel.lastMag * 2.2)) {
        wheel.locked = false;
        wheel.acc = 0;
      }
      wheel.lastT = now;
      wheel.lastMag = mag;
      if (wheel.locked) return;
      wheel.acc += d;
      if (Math.abs(wheel.acc) < 30 && e.deltaMode === 0) return;
      wheel.locked = true;
      wheel.stepT = now;
      const dir = Math.sign(wheel.acc);
      wheel.acc = 0;
      if (modeRef.current === "overview") {
        const i = clusterAt(e.clientX - r.left, e.clientY - r.top);
        goMonth(i >= 0 ? i : 0);
      } else goMonth(idx.current + dir);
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
  }, [clampToMonth, closeCard, clusterAt, flyTo, goMonth, goOverview, monthCam, monthScale, onRest, overviewCam, setCam, zoomTo]);

  /* ── 키보드 ── */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Tab") pointerKind.current = "key";
      if (e.key === "Escape") {
        if (activeRef.current) {
          const id = activeRef.current;
          const inside = card.current?.contains(document.activeElement);
          closeCard();
          if (inside) starEls.current.get(id)?.focus({ preventScroll: true });
        } else if (listOpen) setListOpen(false);
        else if (modeRef.current === "month") goOverview();
        return;
      }
      const tag = (e.target as Element | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || listOpen) return;
      const next = ["ArrowRight", "ArrowDown", "PageDown"].includes(e.key);
      const prev = ["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key);
      if (next || prev) {
        if (modeRef.current === "overview") goMonth(next ? 0 : clusterInfo.length - 1);
        else goMonth(idx.current + (next ? 1 : -1));
      } else if (e.key === "+" || e.key === "=") {
        if (modeRef.current === "overview") goMonth(0);
        else zoomTo(zoomK.current * 1.25);
      } else if (e.key === "-") zoomTo(zoomK.current / 1.25);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeCard, clusterInfo.length, goMonth, goOverview, listOpen, zoomTo]);

  const pickFromList = useCallback(
    (id: string) => {
      const st = starById.get(id);
      setListOpen(false);
      if (!st) return;
      goMonth(clusterOrder.get(st.cluster) ?? 0);
      openCard(id, true);
    },
    [clusterOrder, goMonth, openCard, starById],
  );
  const closeList = useCallback(() => setListOpen(false), []);

  const empty = map.stars.length === 0;
  const lineFor = (id: string) => pos.get(id);

  return (
    <div ref={root} className={styles.cosmos} data-intro="full" data-mode={mode} role="region" aria-label="하이하이 로드맵 우주 지도. 스크롤하거나 방향키로 한 달씩 넘기고, 별에 마우스를 올리거나 초점을 두면 활동 정보가 열려요.">
      {/* 배경: 먼 별 → 은하 띠 성운 → 가까운 별(시차가 서로 다름) */}
      <div className={styles.sky} aria-hidden>
        <div ref={far} className={styles.far} />
        <div className={styles.bandWrap}>
          <div ref={band} className={styles.band} />
        </div>
        <div ref={near} className={styles.near} />
      </div>

      {/* 위: 나가기 · HI-HIGH ROADMAP · 목록(키보드 순서상 별보다 먼저) */}
      <div ref={topBar} className={styles.top} data-ui>
        <Link href="/" className={styles.exit}>
          나가기
        </Link>
        <p className={styles.brand}>HI-HIGH ROADMAP</p>
        <button type="button" className={styles.iconButton} aria-label="활동 목록" aria-expanded={listOpen} aria-controls="cosmos-list" onClick={() => setListOpen((v) => !v)}>
          <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden>
            <path d="M3 5.5h14M3 10h14M3 14.5h9" />
          </svg>
        </button>
      </div>

      {/* 지도 층(배율로 늘어남): 별자리 뒤 어둠(글자 읽을 자리) · 연결선 */}
      <div ref={world} className={styles.world} style={{ width: grid.width, height: grid.height }} aria-hidden>
        {clusterInfo.map((c) => (
          <div key={c.key} className={styles.clear} style={{ left: c.cx - c.rx, top: c.cy - c.ry, width: c.rx * 2, height: c.ry * 2 }} />
        ))}
        <svg className={styles.lines} width={grid.width} height={grid.height}>
          {map.lines.map((l) => {
            const a = lineFor(l.from);
            const b = lineFor(l.to);
            if (!a || !b) return null;
            return <line key={`${l.from}-${l.to}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} vectorEffect="non-scaling-stroke" />;
          })}
        </svg>
      </div>

      {/* 표시 층(화면 고정 크기): 기수 이름 · 별자리 이름표 · 별 */}
      <div className={styles.marks}>
        <div ref={track} className={styles.track}>
          {map.terms.map((t) => (
            <button
              key={t.term}
              ref={(el) => {
                if (el) termEls.current.set(t.term, el);
                else termEls.current.delete(t.term);
              }}
              type="button"
              className={styles.termLabel}
              tabIndex={mode === "overview" ? 0 : -1}
              onClick={(e) => {
                e.stopPropagation();
                const i = map.clusters.findIndex((c) => c.term === t.term);
                goMonth(i >= 0 ? i : 0);
              }}
            >
              {t.term}기
            </button>
          ))}
          {clusterInfo.map((c) => (
            <span
              key={c.key}
              ref={(el) => {
                if (el) captionEls.current.set(c.key, el);
                else captionEls.current.delete(c.key);
              }}
              className={styles.caption}
              aria-hidden
            >
              {c.term}기 · {yearMonth(c.month)}
            </span>
          ))}
          {map.stars.map((s) => (
            <StarButton key={s.id} star={s} active={active?.id === s.id && !active.closing} on={handlers} />
          ))}
        </div>
      </div>

      {/* 활동 정보: 별에서 작은 사각형이 펼쳐진다(사진이 있으면 작은 미리보기 + 글, 없으면 글만) */}
      {current && active && (
        <article
          ref={card}
          key={current.id}
          id="cosmos-card"
          className={styles.card}
          data-ui
          data-photo={current.photoId ? "" : undefined}
          data-closing={active.closing || undefined}
          aria-label={`${current.title} 활동 정보`}
          onPointerEnter={(e) => {
            if (!isMouse(e)) return;
            window.clearTimeout(closeTimer.current);
            if (active.closing) {
              activeRef.current = current.id;
              setActive({ id: current.id, closing: false });
            }
          }}
          onPointerLeave={(e) => {
            if (isMouse(e)) scheduleClose();
          }}
          onBlur={(e) => {
            const to = e.relatedTarget as Node | null;
            if (pointerKind.current === "key" && !(to && e.currentTarget.contains(to)) && to !== starEls.current.get(current.id)) closeCard();
          }}
        >
          <div className={styles.cardInner}>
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
            </div>
          </div>
        </article>
      )}

      {/* 전체 구도로 돌아가기(월별 탐색일 때만) */}
      <button type="button" className={styles.overviewButton} data-ui aria-label="전체 구도 보기" hidden={mode !== "month"} onClick={() => goOverview()}>
        <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden>
          <circle cx="5" cy="6" r="1.6" />
          <circle cx="14.5" cy="4.5" r="1.6" />
          <circle cx="9" cy="11" r="1.6" />
          <circle cx="16" cy="13.5" r="1.6" />
          <circle cx="4.5" cy="15.5" r="1.6" />
        </svg>
      </button>

      <p className={styles.srOnly} aria-live="polite">
        {announce}
      </p>
      {scheduleFailed && <p className={styles.note}>예정 일정을 불러오지 못했어요. 지난 기록만 보여요.</p>}
      {empty && (
        <div className={styles.empty} data-ui>
          <p>아직 별이 된 활동이 없어요.</p>
          <Link href="/schedule">캘린더에서 일정 보기</Link>
        </div>
      )}

      <CosmosList open={listOpen} stars={map.stars} terms={map.terms} onClose={closeList} onPick={pickFromList} />
    </div>
  );
}
