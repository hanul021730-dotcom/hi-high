"use client";
// SCR-P01 홈 지표 (FN-P02): 연도 타임라인 → 대시보드.
// 화면을 고정한 채 스크롤하면 왼쪽 연도가 2021, 2022…로 넘어가고, 오른쪽 누적 기수 · 누적 인원이 올라가며,
// 뒤의 기수별 인원 곡선이 점점 그려진다. 끝에 다다르면 연도가 사라지고 곡선이 대시보드 안으로 들어간다.
// 위로 올리면 되돌아간다. 서버 렌더 · 모션 줄이기에서는 최종 대시보드만 보인다. 값이 없으면 '집계 중'.
import { useEffect, useId, useMemo, useRef } from "react";
import styles from "./growth-story.module.css";

type Props = {
  foundedYear: number;
  currentYear: number;
  term: number;
  members: number;
  total: number;
  counts: number[];
};

type Pt = { x: number; y: number };
type Seg = { a: Pt; c1: Pt; c2: Pt; b: Pt };

const W = 1000;
const H = 400;
const PAD_X = 24;
const TOP = 36;
const BOTTOM = 372;
const PENDING = "집계 중";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => v * v * (3 - 2 * v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const fmt = (n: number) => n.toLocaleString("ko-KR");

/** 점들을 지나는 부드러운 곡선(Catmull-Rom → 베지어). 양 끝은 반사점을 써서 x가 고르게 진행한다. */
function buildCurve(counts: number[]) {
  const n = counts.length;
  const vmax = Math.max(...counts, 1) * 1.08;
  const pts: Pt[] = counts.map((v, i) => ({
    x: PAD_X + (n > 1 ? (i * (W - PAD_X * 2)) / (n - 1) : 0),
    y: BOTTOM - (v / vmax) * (BOTTOM - TOP),
  }));
  const at = (i: number): Pt => {
    if (i < 0) return { x: 2 * pts[0]!.x - pts[1]!.x, y: 2 * pts[0]!.y - pts[1]!.y };
    if (i >= n) return { x: 2 * pts[n - 1]!.x - pts[n - 2]!.x, y: 2 * pts[n - 1]!.y - pts[n - 2]!.y };
    return pts[i]!;
  };
  const segs: Seg[] = [];
  for (let i = 0; i < n - 1; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    segs.push({
      a: p1,
      c1: { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 },
      c2: { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 },
      b: p2,
    });
  }
  const f = (v: number) => v.toFixed(1);
  const line = segs.length
    ? `M${f(segs[0]!.a.x)} ${f(segs[0]!.a.y)}` +
      segs.map((s) => ` C${f(s.c1.x)} ${f(s.c1.y)} ${f(s.c2.x)} ${f(s.c2.y)} ${f(s.b.x)} ${f(s.b.y)}`).join("")
    : "";
  const area = line ? `${line} L${f(pts[n - 1]!.x)} ${H} L${f(pts[0]!.x)} ${H} Z` : "";
  return { pts, segs, line, area };
}

/** k(0 ~ n-1) 위치의 곡선 좌표. */
function pointAt(segs: Seg[], pts: Pt[], k: number): Pt {
  if (!segs.length) return pts[0] ?? { x: 0, y: H };
  const i = Math.min(segs.length - 1, Math.floor(k));
  const t = clamp01(k - i);
  const { a, c1, c2, b } = segs[i]!;
  const u = 1 - t;
  return {
    x: u * u * u * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * b.x,
    y: u * u * u * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * b.y,
  };
}

function Chart({
  curve,
  id,
  live,
  clipRef,
  headRef,
}: {
  curve: ReturnType<typeof buildCurve>;
  id: string;
  live?: boolean;
  clipRef?: React.Ref<SVGRectElement>;
  headRef?: React.Ref<HTMLSpanElement>;
}) {
  const clip = live ? `url(#${id}-clip)` : undefined;
  return (
    <div className={styles.chart}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden>
        <defs>
          <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className={styles.stopTop} />
            <stop offset="1" className={styles.stopBottom} />
          </linearGradient>
          {live && (
            <clipPath id={`${id}-clip`}>
              <rect ref={clipRef} x="0" y="0" width={W} height={H} />
            </clipPath>
          )}
        </defs>
        {[0, 1, 2, 3].map((j) => (
          <line key={j} className={styles.grid} x1="0" x2={W} y1={TOP + ((BOTTOM - TOP) / 3) * j} y2={TOP + ((BOTTOM - TOP) / 3) * j} />
        ))}
        <g clipPath={clip}>
          <path d={curve.area} fill={`url(#${id}-fill)`} />
          <path d={curve.line} className={styles.line} />
        </g>
      </svg>
      {curve.pts.map((p, i) => (
        <span key={i} className={styles.pt} data-pt={i} data-on={live ? undefined : ""} style={{ left: `${p.x / 10}%`, top: `${p.y / 4}%` }} />
      ))}
      {live && <span ref={headRef} className={styles.head} />}
    </div>
  );
}

export function GrowthStory({ foundedYear, currentYear, term, members, total, counts }: Props) {
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const scroller = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const home = useRef<HTMLDivElement>(null);
  const flyer = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const reel = useRef<HTMLDivElement>(null);
  const termRef = useRef<HTMLElement>(null);
  const peopleRef = useRef<HTMLElement>(null);
  const clipRef = useRef<SVGRectElement>(null);
  const headRef = useRef<HTMLSpanElement>(null);

  const n = counts.length;
  const sum = counts.reduce((a, b) => a + b, 0);
  const totalShown = total || sum;
  const termShown = term || n;
  const years = foundedYear ? Math.max(0, currentYear - foundedYear) : 0;
  const yearList = foundedYear ? Array.from({ length: years + 1 }, (_, i) => foundedYear + i) : [];
  const yearCount = yearList.length;
  const story = n >= 2 && yearCount > 0;
  const curve = useMemo(() => buildCurve(counts.length ? counts : [0]), [counts]);

  useEffect(() => {
    const box = scroller.current;
    const st = stage.current;
    if (!story || !box || !st || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cum: number[] = [];
    counts.reduce((acc, v, i) => (cum[i] = acc + v), 0);
    const scale = totalShown && sum ? totalShown / sum : 1;
    const pts = Array.from(st.querySelectorAll<HTMLElement>(`.${styles.flyer} [data-pt]`));
    let frame = 0;
    let lastTerm = -1;

    const update = () => {
      frame = 0;
      const vh = window.innerHeight;
      const rect = box.getBoundingClientRect();
      const run = Math.max(1, box.offsetHeight - vh);
      const p = clamp01(-rect.top / run);
      const a = clamp01((p - 0.03) / 0.72);
      const t = smooth(clamp01((p - 0.8) / 0.15));
      const k = a * (n - 1);

      st.style.setProperty("--t", t.toFixed(4));
      st.style.setProperty("--yi", (a * (yearCount - 1)).toFixed(4));
      st.style.setProperty("--done", t > 0.995 ? "1" : "0");

      // 오른쪽 누적 기수 · 누적 인원
      const i = Math.min(n - 1, Math.floor(k + 0.02));
      const f = k - i;
      const people = (cum[i]! + (i < n - 1 ? Math.max(0, f) * counts[i + 1]! : 0)) * scale;
      if (termRef.current && i !== lastTerm) {
        termRef.current.textContent = String(i + 1);
        lastTerm = i;
      }
      if (peopleRef.current) peopleRef.current.textContent = fmt(Math.round(people));

      // 곡선 그리기 · 점 · 선두 점
      const head = pointAt(curve.segs, curve.pts, k);
      clipRef.current?.setAttribute("width", (head.x + 1).toFixed(1));
      pts.forEach((el, j) => {
        if (k >= j - 1e-3) el.dataset.on = "";
        else delete el.dataset.on;
      });
      if (headRef.current) {
        headRef.current.style.left = `${head.x / 10}%`;
        headRef.current.style.top = `${head.y / 4}%`;
      }

      // 곡선이 대시보드 칸으로 들어간다
      if (home.current && slot.current && flyer.current) {
        const s = st.getBoundingClientRect();
        const h = home.current.getBoundingClientRect();
        const d = slot.current.getBoundingClientRect();
        const fl = flyer.current.style;
        fl.left = `${lerp(h.left, d.left, t) - s.left}px`;
        fl.top = `${lerp(h.top, d.top, t) - s.top}px`;
        fl.width = `${lerp(h.width, d.width, t)}px`;
        fl.height = `${lerp(h.height, d.height, t)}px`;
      }
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    st.dataset.live = "";
    update();
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
    };
  }, [story, counts, n, sum, totalShown, yearCount, curve]);

  const tiles = [
    { label: "운영 기간", value: foundedYear ? years : 0, unit: "년", sub: foundedYear ? `${foundedYear}—${currentYear}` : "" },
    { label: "운영 기수", value: termShown, unit: "기" },
    { label: "현재 활동 회원", value: members, unit: "명" },
    { label: "누적 활동 회원", value: totalShown, unit: "명" },
  ];

  return (
    <div ref={scroller} data-growth-story className={`${styles.scroller}${story ? "" : ` ${styles.static}`}`} style={{ "--n": n } as React.CSSProperties}>
      <div ref={stage} data-stage className={styles.stage}>
        {story && (
          <>
            <div ref={home} className={styles.home} aria-hidden />
            <div ref={flyer} className={styles.flyer} aria-hidden>
              <Chart curve={curve} id={`${rawId}-live`} live clipRef={clipRef} headRef={headRef} />
            </div>
            <div className={styles.years} aria-hidden>
              <div ref={reel} className={styles.reel}>
                {yearList.map((y, j) => (
                  <span key={y} style={{ "--j": j } as React.CSSProperties}>
                    {y}
                  </span>
                ))}
              </div>
            </div>
            <div className={styles.counters} data-counters aria-hidden>
              <p>
                <span>누적 기수</span>
                <strong>
                  <b ref={termRef}>{n}</b>
                  <small>기</small>
                </strong>
              </p>
              <p>
                <span>누적 인원</span>
                <strong>
                  <b ref={peopleRef}>{fmt(totalShown)}</b>
                  <small>명</small>
                </strong>
              </p>
            </div>
          </>
        )}

        <div className={styles.board} data-board>
          <div className={styles.panel}>
            <h3>기수별 인원</h3>
            {n >= 2 ? (
              <>
                <div ref={slot} className={styles.slot}>
                  <Chart curve={curve} id={`${rawId}-board`} />
                </div>
                <div className={styles.axis} aria-hidden>
                  {curve.pts.map((p, i) => (
                    <span key={i} style={{ left: `${p.x / 10}%` }}>
                      {i + 1}기
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <p className={styles.pendingBox}>{PENDING}</p>
            )}
          </div>
          <dl className={styles.tiles}>
            {tiles.map((tile) => (
              <div key={tile.label} className={styles.tile}>
                <dt>{tile.label}</dt>
                {tile.sub && <dd className={styles.sub}>{tile.sub}</dd>}
                <dd>
                  {tile.value ? (
                    <>
                      {fmt(tile.value)}
                      <small>{tile.unit}</small>
                    </>
                  ) : (
                    <span className={styles.pending}>{PENDING}</span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}
