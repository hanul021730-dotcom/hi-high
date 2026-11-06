"use client";
// SCR-P05 로드맵 우주 지도 (FN-P12a, 2026-11-06). 활동 시네마처럼 화면 전체를 쓰는 몰입 화면.
// 기수 = 우주 구역 · 월 = 별자리 · 활동 = 별. 배치는 lib/star-map.ts(서버에서 계산해 넘김).
// 조작: 끌어서 이동 · 휠(가로 이동) · Ctrl+휠/두 손가락(확대) · 확대/축소 버튼 · 방향키 · +/-.
// 별을 누르면 그 별로 살짝 다가가며 카드(사진 · 이름 · 날짜 · 분류 · 상태 · 짧은 설명). 닫으면 보던 자리 · 확대로 돌아간다.
// 입장: 같은 탭 처음이면 약 1.5초 "밤하늘이 열리는" 연출, 다시 오면 짧은 페이드. 모션 줄이기는 연출 없이 바로.
// 페이지 스크롤을 가로채지 않는다(이 화면은 스크롤이 없는 고정 화면이고, 휠은 지도 안에서만 쓴다).
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { compareByMonth, formatRoadmapRange, type RoadmapItem, type RoadmapKind } from "@/lib/schemas/roadmap";
import { hash01, type PlacedStar, type StarInput, type StarMap } from "@/lib/star-map";
import styles from "./cosmos.module.css";

export type CosmosStar = StarInput & {
  summary: string;
  photoId: string | null;
  archiveHref: string | null;
  applyHref?: string | null;
};

type Cam = { x: number; y: number; s: number };
const SEEN_KEY = "hihigh-cosmos-seen";
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const yearMonth = (ym: string) => `${ym.slice(0, 4)}.${ym.slice(5, 7)}`;
const fullDate = (s: { start: string; end: string | null }) => `${s.start.slice(0, 4)}. ${formatRoadmapRange(s.start, s.end)}`;

/** 장식용 배경 별(활동 별보다 희미하게): 고정 해시로 만든 box-shadow 점들 */
function fieldShadows(count: number, w: number, h: number, salt: number, size: number) {
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const x = Math.round(hash01(`f${i}`, salt) * w);
    const y = Math.round(hash01(`g${i}`, salt + 7) * h);
    const tone = hash01(`t${i}`, salt) < 0.25 ? "var(--lime)" : "var(--star-ivory)";
    out.push(`${x}px ${y}px 0 ${size}px color-mix(in srgb, ${tone} ${Math.round(30 + hash01(`a${i}`, salt) * 50)}%, transparent)`);
  }
  return out.join(",");
}
const FAR = fieldShadows(220, 3600, 1800, 11, 0);
const MID = fieldShadows(70, 3600, 1800, 23, 0.6);

export function RoadmapCosmos({ map, scheduleFailed }: { map: StarMap<CosmosStar>; scheduleFailed: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const far = useRef<HTMLDivElement>(null);
  const mid = useRef<HTMLDivElement>(null);
  const nebula = useRef<HTMLDivElement>(null);
  const cam = useRef<Cam>({ x: 0, y: 0, s: 1 });
  const before = useRef<Cam | null>(null); // 카드를 열기 전 자리(닫으면 돌아감)
  const anim = useRef(0);
  const dragged = useRef(false);
  const starButtons = useRef(new Map<string, HTMLButtonElement>());

  const [selected, setSelected] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [listMode, setListMode] = useState<"term" | "month">("term");
  const [activeTerm, setActiveTerm] = useState<number | null>(map.zones[map.zones.length - 1]?.term ?? null);

  const starById = useMemo(() => new Map(map.stars.map((s) => [s.id, s])), [map.stars]);
  const current = selected ? starById.get(selected) : undefined;

  /* ── 카메라 ── */
  const limits = useCallback(() => {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    return { min: coarse ? 0.55 : 0.35, max: 2.2 };
  }, []);
  const apply = useCallback(
    (next: Cam) => {
      const el = root.current;
      if (!el) return;
      const w = el.clientWidth;
      const h = el.clientHeight;
      const { min, max } = limits();
      const s = clamp(next.s, min, max);
      // 지도가 화면 밖으로 다 나가지 않게
      const x = clamp(next.x, w * 0.5 - map.width * s, w * 0.5);
      const y = clamp(next.y, h * 0.5 - map.height * s, h * 0.5);
      cam.current = { x, y, s };
      if (world.current) world.current.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${s})`;
      el.style.setProperty("--s", s.toFixed(4));
      if (far.current) far.current.style.transform = `translate3d(${(x * 0.05).toFixed(1)}px, ${(y * 0.05).toFixed(1)}px, 0)`;
      if (mid.current) mid.current.style.transform = `translate3d(${(x * 0.16).toFixed(1)}px, ${(y * 0.16).toFixed(1)}px, 0)`;
      if (nebula.current) nebula.current.style.transform = `translate3d(${(x * 0.1).toFixed(1)}px, ${(y * 0.1).toFixed(1)}px, 0)`;
      // 지금 화면 가운데가 어느 기수 구역인지
      const cx = (w / 2 - x) / s;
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
    },
    [limits, map.height, map.width, map.zones],
  );
  const stop = () => {
    cancelAnimationFrame(anim.current);
    anim.current = 0;
  };
  const flyTo = useCallback(
    (target: Cam, ms = 700) => {
      stop();
      if (reducedMotion() || ms <= 0) {
        apply(target);
        return;
      }
      const from = { ...cam.current };
      const t0 = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - t0) / ms);
        const k = ease(t);
        apply({ x: from.x + (target.x - from.x) * k, y: from.y + (target.y - from.y) * k, s: from.s + (target.s - from.s) * k });
        anim.current = t < 1 ? requestAnimationFrame(step) : 0;
      };
      anim.current = requestAnimationFrame(step);
    },
    [apply],
  );
  const centerOn = useCallback(
    (wx: number, wy: number, s: number, fx = 0.5, fy = 0.5): Cam => {
      const el = root.current!;
      return { x: el.clientWidth * fx - wx * s, y: el.clientHeight * fy - wy * s, s };
    },
    [],
  );
  const zoomAt = useCallback(
    (px: number, py: number, factor: number) => {
      const { min, max } = limits();
      const c = cam.current;
      const s = clamp(c.s * factor, min, max);
      apply({ x: px - (px - c.x) * (s / c.s), y: py - (py - c.y) * (s / c.s), s });
    },
    [apply, limits],
  );

  /* ── 처음: 입장 연출 종류 · 시작 자리(가장 최근 기수) · 스크롤 잠금 ── */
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
    // 시작 자리: 가장 최근 기수가 화면 오른쪽에 오고, 그 앞 기수의 끝도 조금 보이게(한 우주로 이어져 보이도록)
    const w = el.clientWidth;
    const h = el.clientHeight;
    const s = clamp(Math.min((h / map.height) * 0.95, w / 2400), limits().min, 1.1);
    const zone = map.zones[map.zones.length - 1];
    const cx = !zone ? map.width / 2 : w < 760 ? zone.cx : Math.max(w / 2 / s, zone.x1 + 60 - w / 2 / s);
    apply(centerOn(cx, map.height / 2, s));
    el.setAttribute("data-ready", "");
    const onResize = () => apply(cam.current);
    window.addEventListener("resize", onResize);
    return () => {
      html.style.overflow = prev;
      hidden.forEach((node) => (node.inert = false));
      window.removeEventListener("resize", onResize);
      stop();
    };
  }, [apply, centerOn, limits, map.height, map.width, map.zones]);

  /* ── 끌기 · 두 손가락 확대 · 휠 ── */
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const pointers = new Map<number, { x: number; y: number }>();
    let startDist = 0;
    let startScale = 1;
    let moved = 0;
    const onDown = (e: PointerEvent) => {
      if ((e.target as Element).closest("[data-ui]")) return; // 카드 · 목록 · 버튼 줄은 지도 조작이 아님
      stop();
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved = 0;
      dragged.current = false;
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        startDist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
        startScale = cam.current.s;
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
        if (moved > 6) {
          if (!dragged.current) el.setPointerCapture?.(e.pointerId);
          dragged.current = true;
        }
        if (dragged.current) apply({ ...cam.current, x: cam.current.x + dx, y: cam.current.y + dy });
      } else if (pointers.size === 2) {
        dragged.current = true;
        const [a, b] = [...pointers.values()];
        const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
        const rect = el.getBoundingClientRect();
        const mx = (a!.x + b!.x) / 2 - rect.left;
        const my = (a!.y + b!.y) / 2 - rect.top;
        if (startDist > 0) zoomAt(mx, my, (startScale * (dist / startDist)) / cam.current.s);
      }
    };
    const onUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) startDist = 0;
    };
    const onWheel = (e: WheelEvent) => {
      if ((e.target as Element).closest("[data-ui]")) return; // 목록 · 카드 안 스크롤은 그대로
      e.preventDefault();
      stop();
      const rect = el.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) {
        zoomAt(e.clientX - rect.left, e.clientY - rect.top, Math.exp(-e.deltaY * 0.01));
        return;
      }
      const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? el.clientWidth : 1;
      const dx = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? 0 : e.deltaY) * unit;
      const dy = (e.shiftKey ? e.deltaY : Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaY : 0) * unit;
      apply({ ...cam.current, x: cam.current.x - dx, y: cam.current.y - dy });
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
  }, [apply, zoomAt]);

  /* ── 별 열기 · 닫기 ── */
  const open = useCallback(
    (star: PlacedStar<CosmosStar>) => {
      const el = root.current;
      if (!el) return;
      if (!selected) before.current = { ...cam.current };
      setSelected(star.id);
      const narrow = el.clientWidth < 760;
      const s = clamp(cam.current.s * 1.18, cam.current.s, limits().max);
      // 카드가 가리지 않게: 넓은 화면은 별을 왼쪽, 좁은 화면은 위쪽에
      flyTo(centerOn(star.x, star.y, Math.max(s, narrow ? 0.85 : 0.75), narrow ? 0.5 : 0.36, narrow ? 0.3 : 0.5), 650);
    },
    [centerOn, flyTo, limits, selected],
  );
  const close = useCallback(() => {
    const id = selected;
    setSelected(null);
    if (before.current) flyTo(before.current, 550);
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
      const step = 90;
      const c = cam.current;
      if (e.key === "ArrowLeft") apply({ ...c, x: c.x + step });
      else if (e.key === "ArrowRight") apply({ ...c, x: c.x - step });
      else if (e.key === "ArrowUp") apply({ ...c, y: c.y + step });
      else if (e.key === "ArrowDown") apply({ ...c, y: c.y - step });
      else if (e.key === "+" || e.key === "=") zoomAt(el.clientWidth / 2, el.clientHeight / 2, 1.2);
      else if (e.key === "-") zoomAt(el.clientWidth / 2, el.clientHeight / 2, 1 / 1.2);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [apply, close, listOpen, selected, zoomAt]);

  /** 키보드로 별에 들어가면 화면 밖일 때만 보이게 옮긴다 */
  const reveal = (star: PlacedStar<CosmosStar>) => {
    const el = root.current;
    if (!el) return;
    const c = cam.current;
    const sx = star.x * c.s + c.x;
    const sy = star.y * c.s + c.y;
    if (sx < 60 || sx > el.clientWidth - 60 || sy < 90 || sy > el.clientHeight - 110) flyTo(centerOn(star.x, star.y, c.s), 450);
  };

  const goTerm = (term: number) => {
    const z = map.zones.find((zz) => zz.term === term);
    const el = root.current;
    if (!z || !el) return;
    const { min } = limits();
    const s = clamp(Math.min((el.clientWidth * 0.9) / (z.x1 - z.x0), (el.clientHeight * 0.8) / (z.y1 - z.y0), 1.1), min, 1.1);
    flyTo(centerOn(z.cx, z.cy, s), 900);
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
      role="region"
      aria-label="하이하이 로드맵 우주 지도. 끌거나 방향키로 이동하고, 별을 누르면 활동 카드가 열려요."
      onClick={(e) => {
        // 빈 우주를 누르면(끌지 않았을 때) 카드를 닫는다
        if (dragged.current || !selected) return;
        if ((e.target as Element).closest("[data-star], [data-ui]")) return;
        close();
      }}
    >
      <div className={styles.sky} aria-hidden>
        <div ref={far} className={styles.far} style={{ boxShadow: FAR }} />
        <div ref={nebula} className={styles.nebula} />
        <div ref={mid} className={styles.mid} style={{ boxShadow: MID }} />
      </div>

      {/* 위: 나가기 · 캘린더 · 목록 */}
      <div className={styles.top} data-ui>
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
          <div
            key={z.term}
            className={styles.zone}
            aria-hidden
            style={{ left: z.x0, top: z.y0, width: z.x1 - z.x0, height: z.y1 - z.y0 } as React.CSSProperties}
          >
            <span className={styles.zoneLabel}>{z.term}기</span>
          </div>
        ))}
        {map.clusters.map((c) => (
          <span key={c.key} className={styles.monthLabel} aria-hidden style={{ left: c.x, top: c.y - 150 } as React.CSSProperties}>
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
                "--tw": `${(3 + hash01(s.id, 5) * 4).toFixed(2)}s`,
                "--td": `${(-hash01(s.id, 6) * 6).toFixed(2)}s`,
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
            <i className={styles.dot} aria-hidden />
            <span className={styles.name}>{s.title}</span>
          </button>
        ))}
      </div>

      {/* 아래: 기수로 이동 · 확대 */}
      <div className={styles.bottom} data-ui>
        <nav className={styles.terms} aria-label="기수로 이동">
          {map.zones.map((z) => (
            <button key={z.term} type="button" aria-current={activeTerm === z.term ? "true" : undefined} onClick={() => goTerm(z.term)}>
              {z.term}기
            </button>
          ))}
        </nav>
        <div className={styles.zoom}>
          <button type="button" onClick={() => root.current && zoomAt(root.current.clientWidth / 2, root.current.clientHeight / 2, 1 / 1.25)}>
            축소
          </button>
          <button type="button" onClick={() => root.current && zoomAt(root.current.clientWidth / 2, root.current.clientHeight / 2, 1.25)}>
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
