"use client";
// SCR-P05 로드맵 우주 지도 (FN-P12a, 2026-11-06). 활동 아카이브처럼 화면 전체를 쓰는 몰입 화면.
// 두 단계:
//   1) 전체 보기: 실제 데이터의 기수마다 입체 별무리 하나(galaxy.ts, 캔버스). 제자리에서 아주 천천히 회전하고, 끌면 범위 안에서 각도가 바뀐다.
//      별무리 가운데의 대표 별(입구)을 누르면 들어간다(살짝 휜 길 → 빛을 머금음 → 광채가 넓어지며 활동 별이 첫 활동 월 자리로 펼쳐짐, 1.4초).
//   2) 기수 안: 월별 탐색. 스크롤 · 스와이프 · 방향키 한 번에 한 달씩 그 달 별자리가 가운데에 붙는다(트랙패드 관성은 한 달로 묶음).
//      그 달의 모든 별과 짧은 이름(short)이 화면 안에 겹치지 않게 보인다. 별에 잠깐 머물면(키보드 초점 · 휴대폰 탭) 작은 카드가 펼쳐진다.
//      전체 보기로 돌아갈 때는 짧게 뒤로 물러나며 원래 구도, 방금 들어갔던 대표 별이 잠깐 밝아진다.
// 성능: 전체 보기는 캔버스 한 장(별마다 DOM · CSS 애니메이션 없음), 기수 안은 그 기수 별만 DOM으로. 별 · 글자는 화면 고정 크기 층에서
//   위치만 옮기고, 배경은 그려 둔 타일을 transform으로만 옮긴다.
import Link from "next/link";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { toParagraphs } from "@/lib/format";
import { compareByMonth, formatRoadmapRange, type RoadmapItem, type RoadmapKind } from "@/lib/schemas/roadmap";
import { hash01, type PlacedStar, type StarInput, type StarMap } from "@/lib/star-map";
import styles from "./cosmos.module.css";
import { Galaxy, type RepSpot } from "./galaxy";
import { auroraTexture, farStars, nearStars, readPalette } from "./sky";

export type CosmosStar = StarInput & {
  summary: string;
  /** 별자리용 짧은 이름(원래 이름 title은 카드 · 목록에) */
  short: string;
  photoId: string | null;
  archiveHref: string | null;
  applyHref?: string | null;
};
type Star = PlacedStar<CosmosStar>;
/** k: 세로 늘림(좁은 화면에서 남는 세로 공간을 쓰도록, 기본 1) */
type Cam = { x: number; y: number; s: number; k?: number };
type Flight = { from: Cam; to: Cam; t0: number; ms: number };
type Rect = { l: number; t: number; r: number; b: number };
type View = "overview" | "entering" | "term" | "exiting";

const SEEN_KEY = "hihigh-cosmos-seen";
const NARROW = 760;
const EDGE = 12;
const OPEN_DELAY = 170; // 지나가는 별마다 카드가 번쩍이지 않게: 잠깐 머물러야 열림
const SWITCH_DELAY = 110; // 카드가 열린 상태에서 다른 별로 옮길 때
const CLOSE_DELAY = 260; // 별 · 카드를 벗어난 뒤 접히기까지 여유
const EXIT_MS = 300; // 기수 화면이 물러나는 시간(그동안 전체 보기가 다시 나타남)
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

/* ── 기수 하나의 배치(순수 계산): 화면에 그리기 전에 들어가기 연출의 도착 자리를 미리 구할 때도 쓴다 ── */
type MonthInfo = StarMap["clusters"][number] & { cx: number; cy: number; bw: number; bh: number; rx: number; ry: number; capY: number };
type ViewBox = { w: number; h: number; top: number; bottom: number };
/** 월 선택 화면의 칸 크기(휴대폰은 세로로 돌린 별자리에 맞춰 좁고 길게) */
const cellOf = (narrow: boolean) => (narrow ? { w: 420, h: 600 } : { w: 580, h: 560 });
const GRID_PAD = 120;
function termModel(map: StarMap<CosmosStar>, i: number | null, view: ViewBox) {
  const narrow = view.w < NARROW;
  const term = i === null ? null : (map.terms[i] ?? null);
  const raw = term ? map.stars.filter((s) => s.term === term.term) : [];
  // 휴대폰: 가로로 넓은 별자리는 90도 돌려 세로 공간을 쓴다(별 사이 관계 · id로 정한 자리는 그대로, 방향만)
  const turned = new Set<string>();
  if (narrow) {
    for (const key of new Set(raw.map((s) => s.cluster))) {
      const own = raw.filter((s) => s.cluster === key);
      const bw = Math.max(...own.map((s) => s.lx)) - Math.min(...own.map((s) => s.lx));
      const bh = Math.max(...own.map((s) => s.ly)) - Math.min(...own.map((s) => s.ly));
      if (bw > bh * 1.1) turned.add(key);
    }
  }
  const tStars = raw.map((s) => (turned.has(s.cluster) ? { ...s, lx: -s.ly, ly: s.lx } : s));
  // 활동이 있는 달만, 화면 비율에 가장 크게 들어오는 칸 수로 줄 세운다(빈 달은 만들지 않음)
  const own = map.clusters.filter((c) => c.term === term?.term);
  const availW = view.w - 48;
  const availH = view.h - view.top - view.bottom - 40;
  // 칸은 가장 큰 별자리 + 월 이름 자리(화면에서 약 90px)가 들어가게. 배율에 따라 이름 자리가 달라지니 몇 번 맞춘다
  const box = (key: string) => {
    const own2 = tStars.filter((s) => s.cluster === key);
    return own2.length ? { w: Math.max(...own2.map((s) => s.lx)) - Math.min(...own2.map((s) => s.lx)), h: Math.max(...own2.map((s) => s.ly)) - Math.min(...own2.map((s) => s.ly)) } : { w: 0, h: 0 };
  };
  const maxW = Math.max(0, ...own.map((c) => box(c.key).w));
  const maxH = Math.max(0, ...own.map((c) => box(c.key).h));
  const base = cellOf(narrow);
  const cell = { w: Math.max(base.w, maxW + 240), h: Math.max(base.h, maxH + 200) };
  let cols = 1;
  for (let pass = 0; pass < 4; pass++) {
    let bestS = 0;
    for (let c = 1; c <= Math.max(1, own.length); c++) {
      const rows = Math.ceil(own.length / c);
      const sc = Math.min(availW / (c * cell.w + 2 * GRID_PAD), availH / (rows * cell.h + 2 * GRID_PAD));
      if (sc > bestS + 1e-6) {
        bestS = sc;
        cols = c;
      }
    }
    const need = maxH + 110 / bestS; // 윗줄 별자리 아래 ~ 다음 줄 월 이름 위까지 화면에서 110px
    if (cell.h >= need - 1) break;
    cell.h = need;
  }
  const rows = Math.max(1, Math.ceil(own.length / cols));
  const cells = new Map(
    own.map((c, k) => {
      const lastRow = Math.floor(k / cols) === rows - 1;
      const inRow = lastRow ? own.length - (rows - 1) * cols : cols;
      const offset = ((cols - inRow) * cell.w) / 2; // 마지막 줄이 덜 차면 가운데로
      return [c.key, { x: GRID_PAD + offset + (k % cols) * cell.w + cell.w / 2 + (hash01(c.key, 11) - 0.5) * 40, y: GRID_PAD + Math.floor(k / cols) * cell.h + cell.h / 2 + 30 + (hash01(c.key, 12) - 0.5) * 40 }];
    }),
  );
  const grid = { width: GRID_PAD * 2 + cols * cell.w, height: GRID_PAD * 2 + rows * cell.h, cells };
  const pos = new Map(
    tStars.map((s) => {
      const c = cells.get(s.cluster) ?? { x: 0, y: 0 };
      return [s.id, { x: c.x + s.lx, y: c.y + s.ly }];
    }),
  );
  // 별자리(활동이 있는 달)마다: 가운데 · 크기 · 이름표 자리
  const months: MonthInfo[] = own.map((c) => {
    const at = cells.get(c.key) ?? { x: 0, y: 0 };
    const mine = tStars.filter((s) => s.cluster === c.key);
    const xs = mine.map((s) => s.lx);
    const ys = mine.map((s) => s.ly);
    const top = Math.min(...ys);
    return {
      ...c,
      cx: at.x + (Math.min(...xs) + Math.max(...xs)) / 2,
      cy: at.y + (top + Math.max(...ys)) / 2,
      bw: Math.max(...xs) - Math.min(...xs),
      bh: Math.max(...ys) - top,
      rx: (Math.max(...xs) - Math.min(...xs)) / 2 + 120,
      ry: (Math.max(...ys) - top) / 2 + 110,
      capY: at.y + top, // 이름표는 별자리 맨 위 별에서 화면 기준으로 띄운다(CSS)
    };
  });
  return { term, tStars, grid, pos, months, cell };
}
/** 월 선택 화면: 그 기수의 별자리가 모두 한 화면에 */
function monthsCamFor(grid: { width: number; height: number }, view: ViewBox): Cam {
  const { w, h, top, bottom } = view;
  const availH = h - top - bottom - 40;
  const s = Math.min((w - 48) / grid.width, availH / grid.height);
  return { x: (w - grid.width * s) / 2, y: top + 20 + (availH - grid.height * s) / 2, s, k: 1 };
}
/** 한 달 화면: 그 달 별 · 이름이 모두 화면 안에 들어오는 배율(이름 자리만큼 여백) */
function camFor(months: MonthInfo[], i: number, view: ViewBox): Cam {
  const c = months[i];
  const { w, h, top, bottom } = view;
  if (!c) return { x: 0, y: 0, s: 1 };
  const narrow = w < NARROW;
  const sideRoom = narrow ? 62 : 210; // 양옆 이름 자리(글씨가 커서 넉넉히. 휴대폰은 긴 이름을 두 줄로 접어 폭을 줄임)
  const availH = h - top - bottom - (narrow ? 110 : 150);
  const s = clamp(Math.min((w - 2 * sideRoom) / Math.max(c.bw, 120), availH / Math.max(c.bh, 100)), 0.42, narrow ? 1.3 : 1.6);
  // 가로에 맞추느라 세로가 남으면 별자리를 세로로만 늘려(데스크톱 1.5배 · 휴대폰 2.4배까지) 글씨를 줄이지 않고 이름 자리를 넓힌다
  const k = clamp((availH * (narrow ? 0.86 : 0.8)) / Math.max(c.bh * s, 1), 1, narrow ? 2.4 : 1.5);
  return { x: w / 2 - c.cx * s, y: top + (h - top - bottom) / 2 + 16 - c.cy * s * k, s, k };
}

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
          "--len": (0.78 + hash01(s.id, 8) * 0.5).toFixed(2), // 빛줄기 길이 · 세기는 별마다 조금씩 다르게
          "--si": (0.6 + hash01(s.id, 9) * 0.4).toFixed(2),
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
      {/* 별빛: 늘 켜진 작은 중심(.dot) + 빠르게 사라지는 광채(.halo) + 뾰족한 십자 빛줄기(.spikes, 주요 활동은 대각 빛줄기 .spikes2 더). 광채 · 빛줄기는 서로 다른 주기로 변함 */}
      <i className={styles.body} aria-hidden>
        <i className={styles.halo} />
        <i className={styles.spikes} />
        {s.tier === 1 && <i className={styles.spikes2} />}
        <i className={styles.dot} />
      </i>
      <span className={styles.name} data-name aria-hidden>
        {s.short || s.title}
      </span>
    </button>
  );
});

/* ── 목록(활동명 · 날짜로 빠르게 찾기). 지도 상태가 바뀌어도 다시 그리지 않는다 ── */
type ListProps = { open: boolean; stars: Star[]; terms: StarMap["terms"]; onClose: () => void; onPick: (id: string) => void; onTerm: (term: number) => void };
const CosmosList = memo(function CosmosList({ open, stars, terms, onClose, onPick, onTerm }: ListProps) {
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
              <h3>
                <button type="button" className={styles.listTermButton} onClick={() => onTerm(t.term)} aria-label={`${t.term}기로 들어가기`}>
                  {t.term}기
                </button>
              </h3>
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

export function RoadmapCosmos({ map, scheduleFailed, onExit }: { map: StarMap<CosmosStar>; scheduleFailed: boolean; /** 요약 화면으로 돌아가기(없으면 홈으로) */ onExit?: () => void }) {
  const [burst, setBurst] = useState(0); // 대표 별이 가운데 닿을 때 퍼지는 작은 빛(들어갈 때마다 새로)
  const root = useRef<HTMLDivElement>(null);
  // 요약 위에 열릴 때: 초점을 이 판으로(뒤의 요약 버튼에 남지 않게)
  useEffect(() => {
    if (onExit) root.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 처음 열릴 때 한 번
  }, []);
  const canvas = useRef<HTMLCanvasElement>(null);
  const nebula = useRef<HTMLCanvasElement>(null);
  const nebB = useRef<HTMLDivElement>(null); // 오로라 뒤층(넓고 옅은 장막)
  const nebF = useRef<HTMLDivElement>(null); // 오로라 앞층(가늘고 선명한 결)
  const focusBack = useRef<number | null>(null);
  const world = useRef<HTMLDivElement>(null);
  const far = useRef<HTMLDivElement>(null);
  const near = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const topBar = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLElement>(null);
  const galaxy = useRef<Galaxy | null>(null);
  const repEls = useRef(new Map<number, HTMLButtonElement>());
  const cam = useRef<Cam>({ x: 0, y: 0, s: 1 });
  const flight = useRef<Flight | null>(null);
  const frame = useRef(0);
  const restTimer = useRef(0);
  const vp = useRef({ w: 1440, h: 900, top: 64, bottom: 28 }); // 화면 크기 · 위아래 여백(처음 · 크기 바뀔 때만 잼)
  const starEls = useRef(new Map<string, HTMLButtonElement>());
  const captionEls = useRef(new Map<string, HTMLElement>());
  const sizes = useRef(new Map<HTMLElement, { w: number; h: number }>()); // 글자 크기(화면 고정이라 한 번만 잼)
  const places = useRef(new Map<HTMLElement, string>());
  const para = useRef({ x: 0, y: 0, fx: 0, fy: 0, nx: 0, ny: 0, bx: 0, ex: 0, ez: 0 }); // 배경 시차 누적
  const laid = useRef(""); // 별 · 글자 자리를 마지막으로 잡은 배율 · 기수
  const viewRef = useRef<View>("overview");
  const levelRef = useRef<"months" | "month">("months");
  /** 월별 활동 화면인지(카드 · 스크롤로 달 넘기기는 여기서만) */
  const inMonth = () => viewRef.current === "term" && levelRef.current === "month";
  const idx = useRef(0); // 기수 안: 지금 별자리(그 기수 달 순서)
  const pending = useRef<{ month: number; openId?: string; direct?: boolean } | null>(null);
  const finishEnter = useRef<() => void>(() => {});
  const repSpots = useRef(new Map<number, HTMLDivElement>());
  const labelSizes = useRef(new Map<number, { w: number; h: number }>());
  /** 회전하는 대표 별을 따라 버튼 · 기수 이름을 옮긴다(이름은 늘 정면). 앞쪽일수록 또렷하게, 이름이 겹치면 뒤쪽 것을 감춘다 */
  const placeReps = useRef<(reps: RepSpot[]) => void>(() => {}); // 들어가는 연출이 끝나면 부를 마무리(기수 자리가 잡힐 때 정해짐)
  const exitTimer = useRef(0);
  const dragging = useRef(false);
  const dragged = useRef(false);
  // 카드
  const activeRef = useRef<string | null>(null);
  const pinned = useRef(false); // 클릭 · 탭 · Enter로 연 카드는 바깥을 누를 때까지
  const openTimer = useRef(0);
  const closeTimer = useRef(0);
  const cardDir = useRef({ dx: 14, dy: -18 }); // 고른 별에서 카드 왼쪽 위까지(화면 px)
  const cardSize = useRef({ w: 240, h: 160 });
  const pointerKind = useRef("mouse");

  const [view, setView] = useState<View>("overview");
  const [termIdx, setTermIdx] = useState<number | null>(null);
  const [vsize, setVsize] = useState({ w: 1440, h: 900, top: 64, bottom: 28 }); // 화면 크기(월 선택 칸 배치가 달라진다)
  const [level, setLevel] = useState<"months" | "month">("months"); // 기수 안: 월 선택 · 월별 활동
  const [active, setActive] = useState<{ id: string; closing: boolean } | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [announce, setAnnounce] = useState("");

  const starById = useMemo(() => new Map(map.stars.map((s) => [s.id, s])), [map.stars]);
  // 지금 들어가 있는 기수의 별 · 달(그 기수만 DOM으로 그린다)
  const model = useMemo(() => termModel(map, termIdx, vsize), [map, termIdx, vsize]);
  const { term, tStars, grid, pos, months } = model;
  const current = active ? starById.get(active.id) : undefined;

  /* ── 기수 안 카메라 ── */
  const monthCam = useCallback((i: number): Cam => camFor(months, i, vp.current), [months]);
  const monthsCam = useCallback((): Cam => monthsCamFor(grid, vp.current), [grid]);

  const placeCard = useCallback(() => {
    const el = card.current;
    const id = activeRef.current;
    const p = id ? pos.get(id) : undefined;
    if (!el || !p || vp.current.w < NARROW) return; // 휴대폰은 아래 패널(CSS)
    const { x, y, s, k = 1 } = cam.current;
    const { w, h, top } = vp.current;
    const sx = p.x * s + x;
    const sy = p.y * s * k + y;
    const { w: cw, h: ch } = cardSize.current;
    const l = sx + cardDir.current.dx;
    const t = sy + cardDir.current.dy;
    el.style.translate = `${clamp(l, EDGE, w - EDGE - cw).toFixed(1)}px ${clamp(t, top + 4, h - EDGE - ch).toFixed(1)}px`;
  }, [pos]);

  const paint = useCallback(() => {
    const el = root.current;
    if (!el) return;
    const { x, y, s, k = 1 } = cam.current;
    if (world.current) world.current.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${s.toFixed(4)}, ${(s * k).toFixed(4)})`;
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
    p.ex += dx * 0.05 + dy * 0.02;
    p.ez += dx * 0.13 + dy * 0.05;
    // 성운은 이어 붙이지 않은 그림이라 범위 안에서만 오간다(앞층이 더 크게 = 깊이)
    if (nebB.current) nebB.current.style.transform = `translate3d(${(Math.sin(p.ex / 700) * 36).toFixed(1)}px, ${(Math.cos(p.ex / 900) * 18).toFixed(1)}px, 0)`;
    if (nebF.current) nebF.current.style.transform = `translate3d(${(Math.sin(p.ez / 600) * 80).toFixed(1)}px, ${(Math.cos(p.ez / 800) * 36).toFixed(1)}px, 0)`;
    if (far.current) far.current.style.transform = `translate3d(${wrap(p.fx, 1024)}px, ${wrap(p.fy, 1024)}px, 0)`;
    if (near.current) near.current.style.transform = `translate3d(${wrap(p.nx, 1400)}px, ${wrap(p.ny, 1400)}px, 0)`;
    // 별 · 글자: 배율 · 기수가 바뀔 때만 하나하나 자리를 잡고, 옮기기만 할 때는 감싼 층 하나만 움직인다
    const key = `${s.toFixed(5)}|${k.toFixed(4)}|${term?.term}`;
    if (key !== laid.current) {
      laid.current = key;
      for (const st of tStars) {
        const b = starEls.current.get(st.id);
        const q = pos.get(st.id);
        if (b && q) b.style.translate = `${(q.x * s).toFixed(1)}px ${(q.y * s * k).toFixed(1)}px`;
      }
      for (const c of months) {
        const n = captionEls.current.get(c.key);
        if (n) n.style.translate = `${(c.cx * s).toFixed(1)}px ${(c.capY * s * k).toFixed(1)}px`;
      }
    }
    if (track.current) track.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    if (activeRef.current) placeCard();
  }, [months, placeCard, pos, tStars, term]);

  /** 지금 달 표시: 그 달 별 · 이름표만 또렷하게(이름은 그 달 것만 보임) */
  const markMonth = useCallback(() => {
    const key = months[idx.current]?.key;
    for (const st of tStars) {
      const b = starEls.current.get(st.id);
      if (!b) continue;
      if (st.cluster === key) b.dataset.cur = "";
      else delete b.dataset.cur;
    }
    for (const c of months) {
      const n = captionEls.current.get(c.key);
      if (!n) continue;
      if (c.key === key) n.dataset.cur = "";
      else delete n.dataset.cur;
    }
  }, [months, tStars]);

  /* ── 그 달 이름 정리(멈췄을 때): 모든 이름이 화면 안에 겹치지 않게. 큰 별부터 8방향 중 빈 자리 ── */
  const arrange = useCallback(() => {
    const el = root.current;
    if (!el || !inMonth()) return;
    const { w, h, top } = vp.current;
    const { x, y, s, k = 1 } = cam.current;
    const key = months[idx.current]?.key;
    const kept: Rect[] = [{ l: 0, t: 0, r: w, b: top }];
    const cap = key ? captionEls.current.get(key) : undefined;
    if (cap) {
      const r = cap.getBoundingClientRect();
      if (r.width) kept.push({ l: r.left, t: r.top, r: r.right, b: r.bottom });
    }
    const own = tStars.filter((st) => st.cluster === key);
    const pts = own.map((st) => {
      const q = pos.get(st.id)!;
      return { st, x: q.x * s + x, y: q.y * s * k + y };
    });
    const dots: Rect[] = pts.map((v) => {
      const d = v.st.tier === 1 ? 11 : 7;
      return { l: v.x - d, t: v.y - d, r: v.x + d, b: v.y + d };
    });
    const order = [...pts].sort((a, b) => a.st.tier - b.st.tier || a.st.id.localeCompare(b.st.id));
    // 이름마다 놓을 수 있는 자리(8방향 + 한 칸 더 떨어진 위 · 아래)
    const options = order.map((v) => {
      const name = starEls.current.get(v.st.id)?.querySelector<HTMLElement>("[data-name]") ?? null;
      if (!name) return { v, name, cands: [] as [string, Rect][] };
      let z = sizes.current.get(name);
      if (!z) {
        z = { w: name.offsetWidth, h: name.offsetHeight };
        sizes.current.set(name, z);
      }
      const { w: nw, h: nh } = z;
      const g = v.st.tier === 1 ? 22 : 15; // 별 가장자리에서 이름까지(주요 활동은 별이 커서 더 멀리)
      const d = g * 0.75;
      const base: [number, number][] = [
        [-nw / 2, g], // 아래
        [-nw / 2, -g - nh], // 위
        [g, -nh / 2], // 오른쪽
        [-g - nw, -nh / 2], // 왼쪽
        [d, d],
        [-d - nw, d],
        [d, -d - nh],
        [-d - nw, -d - nh],
        [-nw / 2, nh + 16], // 한 칸 더 아래
        [-nw / 2, -2 * nh - 16], // 한 칸 더 위
      ];
      // 화면 끝에 걸치는 자리는 버리지 않고 화면 안으로 밀어 넣은 자리도 후보로(별에서 너무 멀어지지 않게)
      const cands: [string, Rect][] = [];
      for (const [ox, oy] of base) {
        const r = { l: v.x + ox, t: v.y + oy, r: v.x + ox + nw, b: v.y + oy + nh };
        cands.push([`${ox.toFixed(1)},${oy.toFixed(1)}`, r]);
        const sx = clamp(r.l, 6, w - 6 - nw) - r.l;
        const sy = clamp(r.t, top, h - 6 - nh) - r.t;
        if ((sx || sy) && Math.abs(sx) < nw * 0.8) cands.push([`${(ox + sx).toFixed(1)},${(oy + sy).toFixed(1)}`, { l: r.l + sx, t: r.t + sy, r: r.r + sx, b: r.b + sy }]);
      }
      return { v, name, cands };
    });
    const cost = (k: number, r: Rect, chosen: (Rect | null)[]) => {
      const outside = r.l < 6 || r.r > w - 6 || r.t < top || r.b > h - 6 ? 100 : 0;
      const labels = chosen.filter((c, n) => c && n !== k && hit(r, c, 5)).length + kept.filter((c) => hit(r, c, 5)).length;
      const stars = dots.filter((dd) => hit(r, dd, 1)).length; // 자기 별을 가리는 자리도 피한다
      return outside + labels * 10 + stars * 5;
    };
    // 1) 큰 별부터 차례로 가장 덜 겹치는 자리 2) 아직 겹친 이름은 다른 이름을 다 놓은 상태에서 다시 고르기(몇 번 반복)
    const chosen: (Rect | null)[] = options.map(() => null);
    const placeOf: string[] = options.map(() => "");
    const pick = (k: number) => {
      let best = { place: "", rect: options[k]!.cands[0]?.[1] ?? null, cost: Infinity };
      for (const [place, r] of options[k]!.cands) {
        const c = cost(k, r, chosen);
        if (c < best.cost) best = { place, rect: r, cost: c };
        if (c === 0) break;
      }
      chosen[k] = best.rect;
      placeOf[k] = best.place;
      return best.cost;
    };
    options.forEach((_, k) => pick(k));
    for (let round = 0; round < 3; round++) {
      let bad = 0;
      options.forEach((_, k) => {
        if (chosen[k] && cost(k, chosen[k]!, chosen) > 0) bad += pick(k) > 0 ? 1 : 0;
      });
      if (!bad) break;
    }
    // 정한 자리를 별 기준 px로(이름은 화면 고정 크기라 배율이 바뀌어도 그대로 맞음)
    options.forEach(({ name }, k) => {
      if (!name || !placeOf[k] || places.current.get(name) === placeOf[k]) return;
      places.current.set(name, placeOf[k]!);
      const [ox, oy] = placeOf[k]!.split(",").map(Number);
      name.style.translate = `${ox}px ${oy}px`;
      name.style.textAlign = ox! + (sizes.current.get(name)?.w ?? 0) / 2 < -4 ? "right" : ox! > 4 ? "left" : "center";
    });
  }, [months, pos, tStars]);

  const onRest = useCallback(() => {
    window.clearTimeout(restTimer.current);
    restTimer.current = window.setTimeout(() => {
      if (frame.current || dragging.current) return;
      arrange();
    }, 60);
  }, [arrange]);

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
        const fk = f.from.k ?? 1;
        cam.current = { x: f.from.x + (f.to.x - f.from.x) * k, y: f.from.y + (f.to.y - f.from.y) * k, s: f.from.s + (f.to.s - f.from.s) * k, k: fk + ((f.to.k ?? 1) - fk) * k };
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
    (to: Cam, immediate = false, ms?: number) => {
      const from = { ...cam.current };
      const dist = Math.hypot(to.x - from.x, to.y - from.y) + Math.abs(Math.log(to.s / from.s)) * 500;
      if (immediate || reducedMotion() || dist < 0.5) {
        flight.current = null;
        cam.current = to;
        paint();
        onRest();
        return;
      }
      flight.current = { from, to, t0: performance.now(), ms: ms ?? clamp(240 + dist * 0.1, 300, 520) };
      if (!frame.current) frame.current = requestAnimationFrame(step);
    },
    [onRest, paint, step],
  );
  const setCam = useCallback(
    (c: Cam) => {
      flight.current = null;
      cam.current = c;
      paint();
    },
    [paint],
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

  /* ── 월 이동(기수 안) ── */
  const goMonth = useCallback(
    (i: number, immediate = false) => {
      if (!inMonth()) return;
      const n = clamp(i, 0, months.length - 1);
      const c = months[n];
      if (!c) return;
      if (activeRef.current && !pinned.current) closeCard(true);
      idx.current = n;
      markMonth();
      setAnnounce(`${c.term}기 ${spokenMonth(c.month)}`);
      flyTo(monthCam(n), immediate);
    },
    [closeCard, flyTo, markMonth, monthCam, months],
  );

  /** 월 선택 → 그 달로: 카메라가 그쪽으로 다가가며(0.65초) 활동 별 이름이 펼쳐진다 */
  const openMonth = useCallback(
    (i: number) => {
      if (viewRef.current !== "term") return;
      const n = clamp(i, 0, months.length - 1);
      const c = months[n];
      if (!c) return;
      levelRef.current = "month";
      setLevel("month");
      if (root.current) root.current.dataset.going = "in";
      idx.current = n;
      places.current.clear();
      markMonth();
      setAnnounce(`${c.term}기 ${spokenMonth(c.month)}`);
      flyTo(monthCam(n), false, 650);
    },
    [flyTo, markMonth, monthCam, months],
  );
  /** 월별 활동 → 그 기수의 월 선택(짧게 물러남) */
  const backToMonths = useCallback(() => {
    if (!inMonth()) return;
    closeCard(true);
    levelRef.current = "months";
    setLevel("months");
    if (root.current) root.current.dataset.going = "out";
    setAnnounce(`${term?.term}기 월 선택`);
    flyTo(monthsCam(), false, 480);
    // 방금 보던 달 이름표에 초점(키보드로 이어서 고르기 쉽게)
    const key = months[idx.current]?.key;
    window.setTimeout(() => (key ? captionEls.current.get(key)?.focus({ preventScroll: true }) : undefined), 60);
  }, [closeCard, flyTo, months, monthsCam, term]);

  /* ── 들어가기 · 나오기 ── */
  const enterTerm = useCallback(
    (i: number, month = 0, openId?: string, direct = false) => {
      if (viewRef.current !== "overview" || !map.terms[i]) return;
      window.clearTimeout(exitTimer.current);
      pending.current = { month, openId, direct };
      if (root.current) root.current.dataset.going = "in";
      viewRef.current = "entering";
      galaxy.current?.setHover(null);
      setView("entering");
      const g = galaxy.current;
      if (!g || reducedMotion()) {
        setTermIdx(i); // 모션 줄이기: 연출 없이 바로(아래 효과가 마무리)
        return;
      }
      // 도착 자리는 계산만 미리 해 두고, 기수 화면(별 DOM)은 별이 빛을 머금는 동안 그린다(누르는 순간 끊기지 않게)
      // 기본은 그 기수의 월 선택 화면(활동이 있는 달들이 별자리 구역으로 펼쳐짐), 목록에서 고르면 그 달로 바로
      const m = termModel(map, i, vp.current);
      const c = direct ? camFor(m.months, clamp(month, 0, Math.max(0, m.months.length - 1)), vp.current) : monthsCamFor(m.grid, vp.current);
      const targets = new Map([...m.pos].map(([id, q]) => [id, { x: q.x * c.s + c.x, y: q.y * c.s * (c.k ?? 1) + c.y }]));
      g.enter(
        i,
        targets,
        () => finishEnter.current(),
        () => setTermIdx(i),
      );
    },
    [map],
  );
  const exitTerm = useCallback(() => {
    if (viewRef.current !== "term" || termIdx === null) return;
    closeCard(true);
    viewRef.current = "exiting";
    setView("exiting");
    setAnnounce("전체 보기");
    galaxy.current?.exit(termIdx);
    const back = termIdx;
    exitTimer.current = window.setTimeout(
      () => {
        viewRef.current = "overview";
        setView("overview");
        setTermIdx(null);
        focusBack.current = back; // 대표 별 버튼이 다시 눌릴 수 있게 된 뒤(아래 효과)에 초점을 돌려준다
      },
      reducedMotion() ? 0 : EXIT_MS,
    );
  }, [closeCard, termIdx]);

  // 기수가 정해지면(그림 전에): 첫 활동 월(또는 고른 달) 자리를 잡는다. 들어가는 연출의 마지막(finishEnter)이 화면을 바꾼다
  useLayoutEffect(() => {
    if (termIdx === null || !root.current) return;
    const pend = pending.current ?? { month: 0 };
    pending.current = null;
    laid.current = "";
    places.current.clear();
    idx.current = clamp(pend.month, 0, Math.max(0, months.length - 1));
    const direct = !!pend.direct;
    levelRef.current = direct ? "month" : "months";
    setLevel(levelRef.current);
    cam.current = direct ? monthCam(idx.current) : monthsCam();
    paint();
    markMonth();
    const c = months[idx.current];
    finishEnter.current = () => {
      viewRef.current = "term";
      setView("term");
      if (!direct && !reducedMotion()) setBurst((b) => b + 1);
      if (direct && c) setAnnounce(`${c.term}기 ${spokenMonth(c.month)}`);
      else setAnnounce(`${term?.term}기 월 선택. 달을 고르면 그 달 활동이 펼쳐져요.`);
      window.setTimeout(arrange, 30);
      if (pend.openId) openCard(pend.openId, true);
    };
    // 연출 없이 들어온 경우(모션 줄이기 · 목록에서 다른 기수로 바로 옮김)
    if (viewRef.current !== "entering" || reducedMotion() || !galaxy.current) finishEnter.current();
    // 기수가 바뀔 때만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [termIdx]);
  // 화면 크기가 바뀌면(회전 · 주소창) 지금 단계의 카메라로 다시 맞춘다
  const fitted = useRef(model);
  useLayoutEffect(() => {
    if (fitted.current === model) return;
    const sameTerm = fitted.current.term?.term === model.term?.term;
    fitted.current = model;
    if (!sameTerm || viewRef.current !== "term") return;
    laid.current = "";
    places.current.clear();
    cam.current = levelRef.current === "month" ? monthCam(idx.current) : monthsCam();
    paint();
    window.setTimeout(arrange, 30);
  }, [arrange, model, monthCam, monthsCam, paint]);
  useEffect(() => {
    placeReps.current = (reps) => {
      const shown: Rect[] = [];
      const order = reps.map((r, i) => ({ r, i })).sort((a, b) => b.r.front - a.r.front);
      for (const { r, i } of order) {
        const el = repSpots.current.get(i);
        if (!el) continue;
        let size = labelSizes.current.get(i);
        if (!size) {
          const lab = el.querySelector<HTMLElement>("[data-label]");
          size = { w: lab?.offsetWidth ?? 80, h: lab?.offsetHeight ?? 40 };
          labelSizes.current.set(i, size);
        }
        // 이름은 화면 안으로 밀어 넣는다(별은 그대로)
        const { w: vw } = vp.current;
        const shift = clamp(r.x, 10 + size.w / 2, vw - 10 - size.w / 2) - r.x;
        const rect = { l: r.x + shift - size.w / 2, t: r.y + 30, r: r.x + shift + size.w / 2, b: r.y + 30 + size.h };
        const offscreen = r.x < -20 || r.x > vw + 20 || r.y < 40 || r.y > vp.current.h - 20;
        const clash = offscreen || shown.some((q) => hit(rect, q, 6));
        el.style.setProperty("--shift", `${shift.toFixed(1)}px`);
        if (!clash) shown.push(rect);
        el.style.transform = `translate3d(${r.x.toFixed(1)}px, ${r.y.toFixed(1)}px, 0)`;
        el.style.zIndex = String(Math.round(r.front * 10));
        el.style.setProperty("--front", (clash ? 0 : 0.4 + 0.6 * r.front).toFixed(2));
      }
    };
  });
  // 기수 화면이 보이면 전체 보기 그리기를 멈춘다(한 장 남은 그림은 CSS로 사라짐)
  useEffect(() => {
    const g = galaxy.current;
    if (!g) return;
    if (view === "overview" || view === "exiting") g.start();
    else if (view === "term") g.stop();
    if (view === "overview" && focusBack.current !== null) {
      repEls.current.get(focusBack.current)?.focus({ preventScroll: true });
      focusBack.current = null;
    }
  }, [view]);

  /* ── 별에 붙는 이벤트(한 번 만든 묶음을 모든 별이 함께 쓴다) ── */
  const actRef = useRef<Omit<StarHandlers, "register">>({ enter: () => {}, leave: () => {}, focus: () => {}, blur: () => {}, press: () => {}, key: () => {} });
  useEffect(() => {
    actRef.current = {
      enter: (id, e) => {
        if (!isMouse(e) || !inMonth()) return; // 터치는 탭으로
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
        if (pointerKind.current !== "key" || !inMonth()) return; // 마우스로 누를 때 생기는 초점은 press가 맡는다
        const st = starById.get(id);
        if (!st) return;
        // 다른 달 별로 초점이 가면 그 달로 옮긴 뒤 연다
        const i = months.findIndex((c) => c.key === st.cluster);
        if (i >= 0 && i !== idx.current) goMonth(i);
        openCard(id);
      },
      blur: (_id, e) => {
        if (pointerKind.current !== "key") return;
        if (card.current && e.relatedTarget instanceof Node && card.current.contains(e.relatedTarget)) return;
        if (!pinned.current) closeCard();
      },
      press: (id) => {
        if (dragged.current || !inMonth()) return;
        const st = starById.get(id);
        if (!st) return;
        // 옆 달 별을 누르면 그 달로
        const i = months.findIndex((c) => c.key === st.cluster);
        if (i >= 0 && i !== idx.current) {
          goMonth(i);
          return;
        }
        // 그 달 별: 누르면 카드를 고정(이미 고정된 같은 별을 다시 누르면 닫힘)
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
    if (vp.current.w < NARROW) {
      // 휴대폰 아래 패널: 고른 별이 패널에 가리면 그만큼만 위로 옮긴다
      const { y, s, k = 1 } = cam.current;
      const sy = p.y * s * k + y;
      const limit = el.getBoundingClientRect().top - 56;
      if (sy > limit) flyTo({ ...cam.current, y: cam.current.y - (sy - limit) });
      return;
    }
    const { x, y, s, k = 1 } = cam.current;
    const { w, h } = vp.current;
    const sx = p.x * s + x;
    const sy = p.y * s * k + y;
    // 펼칠 자리: 고른 별 둘레 여러 곳 중 이 달 다른 활동 이름을 가장 덜 가리는 곳(같으면 가까운 곳)
    const { w: cw, h: ch } = cardSize.current;
    const names = [...(root.current?.querySelectorAll<HTMLElement>("[data-star][data-cur]") ?? [])]
      .filter((e) => e.dataset.star !== active.id)
      .map((e) => e.querySelector<HTMLElement>("[data-name]")?.getBoundingClientRect())
      .filter((r): r is DOMRect => !!r && r.width > 0);
    const cands = [
      { dx: 14, dy: -18 },
      { dx: -14 - cw, dy: -18 },
      { dx: 14, dy: 18 - ch },
      { dx: -14 - cw, dy: 18 - ch },
      { dx: -cw / 2, dy: 34 },
      { dx: -cw / 2, dy: -34 - ch },
      { dx: 70, dy: -ch / 2 },
      { dx: -70 - cw, dy: -ch / 2 },
      { dx: 40, dy: 40 },
      { dx: -40 - cw, dy: 40 },
      { dx: 40, dy: -40 - ch },
      { dx: -40 - cw, dy: -40 - ch },
    ];
    let best = cands[0]!;
    let bestScore = Infinity;
    cands.forEach((q, k) => {
      const l = clamp(sx + q.dx, EDGE, w - EDGE - cw);
      const t = clamp(sy + q.dy, vp.current.top + 4, h - EDGE - ch);
      const cover = names.reduce((a, r) => a + Math.max(0, Math.min(l + cw, r.right + 4) - Math.max(l, r.left - 4)) * Math.max(0, Math.min(t + ch, r.bottom + 4) - Math.max(t, r.top - 4)), 0);
      const self = sx > l - 6 && sx < l + cw + 6 && sy > t - 6 && sy < t + ch + 6 ? 1e6 : 0; // 고른 별 자체를 가리지 않게
      const score = cover * 100 + self + Math.hypot(l + cw / 2 - sx, t + ch / 2 - sy) + k;
      if (score < bestScore) {
        bestScore = score;
        best = q;
      }
    });
    cardDir.current = best;
    el.dataset.dir = (best.dx >= 0 ? "r" : "l") + (best.dy >= -ch / 2 ? "d" : "u");
    placeCard();
  }, [active, flyTo, placeCard, pos]);

  /* ── 처음: 배경 · 전체 보기 캔버스 · 화면 재기 · 입장 연출 종류 · 스크롤 잠금 ── */
  const measure = useCallback(() => {
    const el = root.current;
    if (!el) return;
    const t = topBar.current;
    vp.current = { w: el.clientWidth, h: el.clientHeight, top: t ? t.offsetTop + t.offsetHeight + 8 : 64, bottom: 28 };
    const v = vp.current;
    setVsize((o) => (o.w === v.w && o.h === v.h && o.top === v.top ? o : { ...v }));
  }, []);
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
    measure();
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2); // 휴대폰은 캔버스 해상도를 낮춰 가볍게
    try {
      const p = readPalette(el);
      if (far.current) far.current.style.backgroundImage = `url(${farStars(p)})`;
      if (near.current) near.current.style.backgroundImage = `url(${nearStars(p)})`;
      const small = coarse || vp.current.w < NARROW;
      window.setTimeout(() => {
        // 오로라 장막: 휴대폰은 한 겹 · 작게, 데스크톱은 앞뒤 두 겹(다른 빠르기로 흐름)
        const tw = Math.min(1600, Math.round(vp.current.w * (small ? 1.2 : 1.1)));
        const th = Math.min(1100, Math.round(vp.current.h * 1.06));
        auroraTexture(p, tw, th, "back", (url) => {
          if (nebB.current) nebB.current.style.backgroundImage = `url(${url})`;
          root.current?.setAttribute("data-neb", "");
          if (small) return;
          auroraTexture(p, tw, th, "front", (u) => {
            if (nebF.current) nebF.current.style.backgroundImage = `url(${u})`;
          });
        });
      }, 400);
      if (canvas.current) {
        const terms = map.terms.map((t) => ({ term: t.term, stars: map.stars.filter((s) => s.term === t.term).map((s) => ({ id: s.id, tier: s.tier, upcoming: s.status === "upcoming" })) }));
        const { w, h, top, bottom } = vp.current;
        galaxy.current = new Galaxy(canvas.current, nebula.current!, p, terms, reducedMotion(), coarse || w < NARROW);
        galaxy.current.onFrame = (reps) => placeReps.current(reps);
        galaxy.current.layout(w, h, top + 10, bottom + 30, dpr, coarse ? 20 : 24);
        galaxy.current.start();
      }
    } catch (error) {
      console.warn("cosmos sky failed", error);
    }
    el.setAttribute("data-ready", "");
    document.fonts?.ready.then(() => {
      sizes.current.clear();
      arrange();
    });
    const onResize = () => {
      const before = `${vp.current.w}x${vp.current.h}`;
      measure();
      if (`${vp.current.w}x${vp.current.h}` === before) return;
      const { w, h, top, bottom } = vp.current;
      galaxy.current?.layout(w, h, top + 10, bottom + 30, dpr, coarse ? 20 : 24);
      laid.current = "";
      sizes.current.clear();
      places.current.clear();
      // 크기에 맞춘 배치는 다음 그림에서 바뀌므로, 자리 잡기는 배치 효과(아래)가 맡는다
    };
    window.addEventListener("resize", onResize);
    // 휴대폰 주소창 · 아래 도구 막대가 나타나거나 사라질 때도 다시 맞춘다
    window.visualViewport?.addEventListener("resize", onResize);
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
      window.visualViewport?.removeEventListener("resize", onResize);
      cancelAnimationFrame(frame.current);
      galaxy.current?.stop();
      [restTimer, openTimer, closeTimer, exitTimer].forEach((r) => window.clearTimeout(r.current));
    };
    // 처음 한 번만(크기가 바뀔 때의 처리는 onResize)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── 포인터 · 휠 ── */
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const pointers = new Map<number, { x: number; y: number }>();
    let start = { x: 0, y: 0, t: 0, cam: cam.current, lx: 0, ly: 0 };
    const wheel = { acc: 0, lastT: 0, lastMag: 0, locked: false, stepT: 0 };
    const local = (e: { clientX: number; clientY: number }) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    const onDown = (e: PointerEvent) => {
      pointerKind.current = e.pointerType;
      if ((e.target as Element).closest("[data-ui]")) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      dragged.current = false;
      if (pointers.size === 1) {
        if (flight.current) {
          // 잡는 순간 그 자리에 멈춘다
          flight.current = null;
          cancelAnimationFrame(frame.current);
          frame.current = 0;
        }
        start = { x: e.clientX, y: e.clientY, t: performance.now(), cam: { ...cam.current }, lx: e.clientX, ly: e.clientY };
      }
    };
    const onMove = (e: PointerEvent) => {
      const v = viewRef.current;
      const p = pointers.get(e.pointerId);
      if (!p) {
        // 누르지 않고 움직일 때: 전체 보기에서 별무리에 올리면 그 별무리 회전이 멈추고 대표 별이 밝아짐
        if (v === "overview" && isMouse(e) && galaxy.current) {
          const q = local(e);
          const i = galaxy.current.hitTest(q.x, q.y);
          galaxy.current.setHover(i);
          el.style.cursor = i === null ? "" : "pointer";
        }
        return;
      }
      p.x = e.clientX;
      p.y = e.clientY;
      if (pointers.size > 1) return; // 두 손가락: 확대는 쓰지 않음(월 화면은 그 달이 늘 다 보이게 맞춰짐)
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (!dragged.current && Math.hypot(dx, dy) < 8) return;
      if (!dragged.current) {
        dragged.current = true;
        dragging.current = true;
        el.setPointerCapture?.(e.pointerId);
        if (activeRef.current && !pinned.current) closeCard(true);
      }
      if (v === "overview") {
        // 전체 보기: 끌면 범위 안에서 각도만 바뀜
        galaxy.current?.drag(e.clientX - start.lx, e.clientY - start.ly);
        start.lx = e.clientX;
        start.ly = e.clientY;
        return;
      }
      if (v !== "term" || levelRef.current !== "month") return; // 월 선택 화면은 끌어도 그대로(달을 눌러 고른다)
      // 월별 활동: 손가락을 따라 움직이고, 놓으면 한 달 넘기거나 제자리
      setCam({ ...start.cam, x: start.cam.x + dx, y: start.cam.y + dy * 0.6 });
    };
    const onUp = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.delete(e.pointerId);
      if (pointers.size > 0) return;
      dragging.current = false;
      const v = viewRef.current;
      if (!dragged.current) {
        // 탭 · 클릭
        if ((e.target as Element).closest("[data-star], [data-ui], [data-rep], [data-cap]")) return;
        if (v === "overview") {
          const q = local(e);
          const i = galaxy.current?.hitTest(q.x, q.y) ?? null;
          if (i !== null) enterTerm(i);
          return;
        }
        if (v === "term" && levelRef.current === "months") {
          // 월 선택: 별자리 구역(이름표 밖)을 눌러도 그 달로
          const q = local(e);
          const { x, y, s: sc, k = 1 } = cam.current;
          let best = -1;
          let bestD = Infinity;
          months.forEach((c, i) => {
            const dx = (q.x - (c.cx * sc + x)) / Math.max(40, (c.rx + 40) * sc);
            const dy = (q.y - (c.cy * sc * k + y)) / Math.max(40, (c.ry + 60) * sc * k);
            const d = dx * dx + dy * dy;
            if (d < 1 && d < bestD) {
              bestD = d;
              best = i;
            }
          });
          if (best >= 0) openMonth(best);
          return;
        }
        if (v === "term" && activeRef.current) closeCard();
        return;
      }
      if (v !== "term" || levelRef.current !== "month") return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      const d = Math.abs(dx) > Math.abs(dy) ? -dx : -dy; // 왼쪽 · 위로 밀면 다음 달
      const speed = Math.abs(d) / Math.max(1, performance.now() - start.t);
      if (Math.abs(d) > 56 || (speed > 0.35 && Math.abs(d) > 16)) goMonth(idx.current + Math.sign(d));
      else goMonth(idx.current);
    };
    const onWheel = (e: WheelEvent) => {
      if ((e.target as Element).closest("[data-ui]")) return; // 목록 · 카드 안 스크롤은 그대로
      e.preventDefault();
      if (!inMonth() || e.ctrlKey || e.metaKey) return;
      const now = performance.now();
      const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? vp.current.h : 1;
      const d = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * unit;
      const mag = Math.abs(d);
      // 한 동작(관성 포함)은 한 달만. 마우스 휠 한 칸(크고 고른 값)은 칸마다, 트랙패드는 관성이 줄어드는 동안은 같은 동작으로 묶는다
      // (페이지가 바빠 이벤트 사이가 벌어져도 값이 계속 줄고 있으면 관성이다). 다시 세게 밀거나 충분히 멈추면 다음 동작
      const gap = now - wheel.lastT;
      const notch = e.deltaMode !== 0 || (mag >= 50 && Number.isInteger(d) && (mag % 50 === 0 || mag === wheel.lastMag));
      const fresh = notch ? gap > 120 : gap > 320 || (gap > 140 && mag > wheel.lastMag * 1.3) || (now - wheel.stepT > 160 && mag > Math.max(16, wheel.lastMag * 2.2));
      if (fresh) {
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
      goMonth(idx.current + dir);
    };
    const onLeave = () => galaxy.current?.setHover(null);
    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("wheel", onWheel);
    };
  }, [closeCard, enterTerm, goMonth, months, openMonth, setCam]);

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
        else if (inMonth()) backToMonths();
        else if (viewRef.current === "term") exitTerm();
        else if (viewRef.current === "overview") onExit?.(); // 전체 우주 → 요약
        return;
      }
      const tag = (e.target as Element | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || listOpen || !inMonth()) return;
      const next = ["ArrowRight", "ArrowDown", "PageDown"].includes(e.key);
      const prev = ["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key);
      if (!next && !prev) return;
      e.preventDefault();
      goMonth(idx.current + (next ? 1 : -1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [backToMonths, closeCard, exitTerm, goMonth, listOpen, onExit]);

  const pickFromList = useCallback(
    (id: string) => {
      const st = starById.get(id);
      setListOpen(false);
      if (!st) return;
      const ti = map.terms.findIndex((t) => t.term === st.term);
      const mi = map.clusters.filter((c) => c.term === st.term).findIndex((c) => c.key === st.cluster);
      // 목록에서 활동을 고르면 단계를 건너뛰고 그 달로 바로(카드까지)
      if (viewRef.current === "overview") enterTerm(ti, mi, id, true);
      else if (viewRef.current === "term" && ti === termIdx) {
        if (levelRef.current === "months") openMonth(mi);
        else goMonth(mi);
        openCard(id, true);
      } else if (viewRef.current === "term") {
        // 다른 기수: 바로 그 기수 그 달로
        closeCard(true);
        pending.current = { month: mi, openId: id, direct: true };
        setTermIdx(ti);
      }
    },
    [closeCard, enterTerm, goMonth, map.clusters, map.terms, openCard, openMonth, starById, termIdx],
  );
  const closeList = useCallback(() => setListOpen(false), []);
  /** 목록에서 기수 이름: 그 기수 첫 활동 월로 바로 */
  const pickTerm = useCallback(
    (termNo: number) => {
      const ti = map.terms.findIndex((t) => t.term === termNo);
      setListOpen(false);
      if (ti < 0) return;
      if (viewRef.current === "overview") enterTerm(ti, 0);
      else if (viewRef.current === "term" && ti === termIdx) backToMonths();
      else if (viewRef.current === "term") {
        closeCard(true);
        pending.current = { month: 0 };
        setTermIdx(ti);
      }
    },
    [backToMonths, closeCard, enterTerm, map.terms, termIdx],
  );

  const empty = map.stars.length === 0;
  const lineFor = (id: string) => pos.get(id);
  const inTerm = termIdx !== null;
  const termLines = useMemo(() => map.lines.filter((l) => pos.has(l.from) && pos.has(l.to)), [map.lines, pos]);

  return (
    <div ref={root} tabIndex={-1} className={styles.cosmos} data-intro="full" data-view={view} data-level={inTerm ? level : undefined} data-card-open={(active && !active.closing) || undefined} role="region" aria-label="하이하이 로드맵 우주 지도. 기수 별무리의 대표 별을 누르면 그 기수의 월별 활동으로 들어가요.">
      {/* 배경: 먼 별 → 가까운 별(시차가 서로 다름) → 가장자리 오로라 장막(가운데는 어둡게 비움) */}
      <div className={styles.sky} aria-hidden>
        <div ref={far} className={styles.far} />
        <div ref={near} className={styles.near} />
        {/* 오로라: 위 · 아래 가장자리에 얇게 접힌 장막, 앞뒤 두 겹이 다른 빠르기로 흐른다. 한 달 화면에서는 글자를 위해 옅게 */}
        <div className={styles.nebBack}>
          <div ref={nebB} className={styles.nebImg} />
        </div>
        <div className={styles.nebFront}>
          <div ref={nebF} className={styles.nebImg} />
        </div>
      </div>

      {/* 전체 보기: 기수별 입체 별무리(캔버스) */}
      <canvas ref={nebula} className={styles.nebula} aria-hidden />
      <canvas ref={canvas} className={styles.galaxy} aria-hidden />
      {/* 들어갈 때 별 안에서 넓어지는 광채(transform · opacity만) */}
      <div className={styles.bloom} aria-hidden />
      {burst > 0 && (
        <div key={burst} className={styles.burst} aria-hidden>
          {Array.from({ length: 14 }, (_, k) => (
            <i key={k} style={{ "--a": `${(k / 14) * 360 + (k % 3) * 9}deg`, "--d": `${70 + (k % 4) * 34}px`, "--k": k } as React.CSSProperties} />
          ))}
        </div>
      )}

      {/* 위: 나가기 · HI-HIGH ROADMAP · 목록(키보드 순서상 별보다 먼저) */}
      <div ref={topBar} className={styles.top} data-ui>
        {onExit ? (
          <button type="button" className={styles.exit} onClick={onExit}>
            나가기
          </button>
        ) : (
          <Link href="/" className={styles.exit}>
            나가기
          </Link>
        )}
        <p className={styles.brand}>HI-HIGH 활동 기록</p>
        <button type="button" className={styles.iconButton} aria-label="활동 목록" aria-expanded={listOpen} aria-controls="cosmos-list" onClick={() => setListOpen((v) => !v)}>
          <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden>
            <path d="M3 5.5h14M3 10h14M3 14.5h9" />
          </svg>
        </button>
      </div>

      {/* 전체 보기: 대표 별(입구) 버튼 · 기수 이름(늘 정면) */}
      <div className={styles.reps} inert={view !== "overview"}>
        {map.terms.map((t, i) => {
          const count = map.stars.filter((s) => s.term === t.term).length;
          return (
            <div
              key={t.term}
              ref={(el) => {
                if (el) repSpots.current.set(i, el);
                else repSpots.current.delete(i);
              }}
              className={styles.repSpot}
            >
              <button
                ref={(el) => {
                  if (el) repEls.current.set(i, el);
                  else repEls.current.delete(i);
                }}
                type="button"
                data-rep
                className={styles.rep}
                aria-label={`${t.term}기로 들어가기, 활동 ${count}개, ${yearMonth(t.months[0] ?? "")}부터 ${yearMonth(t.months[t.months.length - 1] ?? "")}까지`}
                onFocus={() => {
                  galaxy.current?.setFocus(i);
                  if (pointerKind.current === "key") galaxy.current?.bringToFront(i); // 키보드로 고르면 뒤쪽 기수도 앞으로 돌려 온다
                }}
                onBlur={() => galaxy.current?.setFocus(null)}
                onPointerEnter={() => galaxy.current?.setHover(i)}
                onPointerLeave={() => galaxy.current?.setHover(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  enterTerm(i);
                }}
              />
              <p className={styles.repLabel} data-label aria-hidden>
                <b>{t.term}기</b>
                <span>
                  {yearMonth(t.months[0] ?? "")} – {yearMonth(t.months[t.months.length - 1] ?? "")}
                </span>
              </p>
            </div>
          );
        })}
      </div>

      {/* 기수 안: 지도 층(배율로 늘어남) — 별자리 뒤 어둠 · 연결선 */}
      <div ref={world} className={styles.world} style={{ width: grid.width, height: grid.height }} aria-hidden>
        {months.map((c) => (
          <div key={c.key} className={styles.clear} style={{ left: c.cx - c.rx, top: c.cy - c.ry, width: c.rx * 2, height: c.ry * 2 }} />
        ))}
        <svg className={styles.lines} width={grid.width} height={grid.height}>
          {termLines.map((l) => {
            const a = lineFor(l.from)!;
            const b = lineFor(l.to)!;
            return <line key={`${l.from}-${l.to}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} vectorEffect="non-scaling-stroke" />;
          })}
        </svg>
      </div>

      {/* 기수 안: 표시 층(화면 고정 크기) — 별자리 이름표 · 별 */}
      <div className={styles.marks} inert={view !== "term"}>
        <div ref={track} className={styles.track}>
          {months.map((c, i) => {
            const n = tStars.filter((st) => st.cluster === c.key).length;
            return (
              <button
                type="button"
                key={c.key}
                ref={(el) => {
                  if (el) captionEls.current.set(c.key, el);
                  else captionEls.current.delete(c.key);
                }}
                className={styles.caption}
                data-cap
                tabIndex={level === "months" ? 0 : -1}
                aria-hidden={level === "month" || undefined}
                aria-label={`${spokenMonth(c.month)}, 활동 ${n}개 보기`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (levelRef.current === "months") openMonth(i);
                }}
              >
                <b className={styles.capMonth}>{Number(c.month.slice(5, 7))}월</b>
                <span className={styles.capYear}>{c.month.slice(0, 4)}</span>
                <span className={styles.capFull}>
                  {c.term}기 · {yearMonth(c.month)}
                </span>
              </button>
            );
          })}
          <div className={styles.starLayer} inert={level !== "month"}>
            {tStars.map((s) => (
              <StarButton key={s.id} star={s} active={active?.id === s.id && !active.closing} on={handlers} />
            ))}
          </div>
        </div>
      </div>

      {/* 활동 정보: 별에서 작은 사각형이 펼쳐진다(사진이 있으면 작은 미리보기 + 글, 없으면 글만) */}
      {current && active && inTerm && (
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

      {/* 전체 보기로 돌아가기(기수 안에서만) */}
      {/* 돌아가기는 한 단계씩: 월별 활동 → 그 기수의 월 선택 → 전체 구 */}
      <button
        type="button"
        className={styles.overviewButton}
        data-ui
        aria-label={level === "month" ? `${term?.term ?? ""}기 월 선택으로 돌아가기` : "전체 우주로 돌아가기"}
        hidden={view !== "term"}
        onClick={() => (inMonth() ? backToMonths() : exitTerm())}
      >
        <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden>
          <circle cx="5" cy="6" r="1.6" />
          <circle cx="14.5" cy="4.5" r="1.6" />
          <circle cx="9" cy="11" r="1.6" />
          <circle cx="16" cy="13.5" r="1.6" />
          <circle cx="4.5" cy="15.5" r="1.6" />
        </svg>
        <span>{level === "month" ? "월 선택" : "전체 우주"}</span>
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

      <CosmosList open={listOpen} stars={map.stars} terms={map.terms} onClose={closeList} onPick={pickFromList} onTerm={pickTerm} />
    </div>
  );
}
