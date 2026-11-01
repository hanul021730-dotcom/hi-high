"use client";
// SCR-P03 ②③ 대표 사진 캐러셀 + 설명 패널 (FN-P09a). 시안 activities-carousel.html의 render() 수식 · 동작을 그대로 옮겼다.
// 데이터는 props로만. 상태: 위치(pos) · 패널 대상 · 호버 · 드래그. 애니메이션 루프는 ref로 돈다.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { DeptBadge } from "@/components/common";
import { formatShortDate } from "@/lib/format";
import type { Dept } from "@/lib/schemas/common";

export type CarouselItem = {
  id: string;
  title: string;
  dept: Dept;
  type: string;
  date: string;
  author: string;
  participants: number | null;
  bodyExcerpt: string;
  coverFileId: string | null;
  instagramUrl: string | null;
};

const AUTOPLAY_MS = 3800; // 0이면 자동 이동 없음
const DEPT_VAR: Record<Dept, string> = { 홍보부: "var(--dept-promo)", 문화부: "var(--dept-culture)", 봉사부: "var(--dept-volunteer)", 공통: "var(--dept-common)" };

/** 거리 d에 따른 배치 (FN-P09a 배치 수식) */
function place(d: number, spacing: number): CSSProperties {
  const a = Math.abs(d);
  const s = Math.sign(d);
  const x = s * (Math.min(a, 1) * spacing + Math.max(a - 1, 0) * spacing * 0.62);
  const scale = Math.max(0.5, 1.12 - a * 0.2);
  const y = Math.min(a * a * 16, 120);
  const rot = -Math.max(-48, Math.min(48, d * 26));
  return {
    transform: `translate3d(${x}px, ${y}px, ${-a * 150}px) rotateY(${rot}deg) scale(${scale})`,
    filter: `blur(${Math.min(a * 2.2, 6)}px) brightness(${1 - Math.min(a * 0.12, 0.45)})`,
    opacity: a > 3.2 ? 0 : Math.max(0.2, 1 - a * 0.22),
    zIndex: 100 - Math.round(a * 10),
  };
}

export function ActivityCarousel({ items }: { items: CarouselItem[] }) {
  const n = items.length;
  const router = useRouter();
  const stageRef = useRef<HTMLDivElement>(null);
  const posRef = useRef(0);
  const targetRef = useRef(0);
  const rafRef = useRef(0);
  const rafAtRef = useRef(0);
  const animateRef = useRef<() => void>(() => {});
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hoveringRef = useRef(false);
  const drag = useRef({ x: 0, pos: 0, moved: false, active: false });
  const wheelAcc = useRef(0);
  const [pos, setPos] = useState(0);
  const [panelIndex, setPanelIndex] = useState<number | null>(null);
  const [hovering, setHovering] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const [touch, setTouch] = useState(false);
  const [reduced, setReduced] = useState(false);

  // 기기 특성 (hover 없음 · 모션 줄임 · 좁은 화면) — 이벤트 때만 갱신
  useEffect(() => {
    const mqTouch = window.matchMedia("(hover: none)");
    const mqReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      setTouch(mqTouch.matches);
      setReduced(mqReduced.matches);
      setNarrow((stageRef.current?.clientWidth ?? 600) < 520);
    };
    const id = requestAnimationFrame(apply);
    mqTouch.addEventListener("change", apply);
    mqReduced.addEventListener("change", apply);
    window.addEventListener("resize", apply);
    return () => {
      cancelAnimationFrame(id);
      mqTouch.removeEventListener("change", apply);
      mqReduced.removeEventListener("change", apply);
      window.removeEventListener("resize", apply);
    };
  }, []);

  // 애니메이션 루프: target으로 14%씩 다가간다(모션 줄임이면 즉시)
  useEffect(() => {
    animateRef.current = () => {
      rafRef.current = 0;
      const diff = targetRef.current - posRef.current;
      if (Math.abs(diff) < 0.002) {
        posRef.current = targetRef.current;
        setPos(posRef.current);
        return;
      }
      posRef.current += diff * (reduced ? 1 : 0.14);
      setPos(posRef.current);
      rafAtRef.current = performance.now();
      rafRef.current = requestAnimationFrame(() => animateRef.current());
    };
  }, [reduced]);

  const kick = useCallback(() => {
    // 숨은 탭 등에서 프레임이 멈춘 채 남아 있으면(1초 이상) 버리고 새로 건다
    if (rafRef.current && performance.now() - rafAtRef.current > 1000) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (!rafRef.current) {
      rafAtRef.current = performance.now();
      rafRef.current = requestAnimationFrame(() => animateRef.current());
    }
  }, []);

  const go = useCallback(
    (t: number) => {
      if (n === 0) return;
      const target = ((t % n) + n) % n;
      targetRef.current = target;
      if (Math.abs(target - posRef.current) > n / 2) posRef.current += Math.sign(target - posRef.current) * n;
      kick();
      if (touch) setPanelIndex(target);
    },
    [kick, n, touch],
  );

  const stop = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);
  const start = useCallback(() => {
    stop();
    if (reduced || touch || AUTOPLAY_MS <= 0 || n < 2) return;
    timerRef.current = setInterval(() => {
      if (!hoveringRef.current && !drag.current.active) go(Math.round(targetRef.current) + 1);
    }, AUTOPLAY_MS);
  }, [go, n, reduced, stop, touch]);

  // 자동 이동 시작 · 정리 (항목이 바뀌면 페이지가 key로 다시 마운트한다)
  useEffect(() => {
    start();
    return () => {
      stop();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    };
  }, [start, stop]);

  // 휠: 가로/세로 중 큰 쪽, 60 넘으면 1칸 (passive:false 필요 → 직접 등록)
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (e: WheelEvent) => {
      const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      wheelAcc.current += dx;
      if (Math.abs(wheelAcc.current) > 60) {
        go(Math.round(targetRef.current) + Math.sign(wheelAcc.current));
        wheelAcc.current = 0;
      }
      e.preventDefault();
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, [go]);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag.current = { x: e.clientX, pos: posRef.current, moved: false, active: true };
    stop();
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d.active) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) <= 6) return; // 6px까지는 클릭으로 본다
    if (!d.moved) {
      d.moved = true;
      setDragging(true);
      stageRef.current?.setPointerCapture(e.pointerId); // 드래그가 시작된 뒤에만 잡는다(클릭 대상 보호)
    }
    posRef.current = d.pos - dx / 180;
    setPos(posRef.current);
  };
  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d.active) return;
    d.active = false;
    if (d.moved) {
      if (stageRef.current?.hasPointerCapture(e.pointerId)) stageRef.current.releasePointerCapture(e.pointerId);
      setDragging(false);
      go(Math.round(posRef.current));
    }
    setTimeout(() => (drag.current.moved = false), 0);
    start();
  };

  const open = (item: CarouselItem) => {
    if (item.instagramUrl) window.open(item.instagramUrl, "_blank", "noopener,noreferrer");
    else router.push(`/activities/${item.id}`);
  };
  const onCardClick = (i: number) => {
    const item = items[i];
    if (!item || drag.current.moved) return;
    if (touch && Math.round(posRef.current) !== i) {
      go(i);
      setPanelIndex(i);
      return;
    }
    open(item);
  };

  const spacing = narrow ? 150 : 215;
  const focus = n ? ((Math.round(pos) % n) + n) % n : 0;
  const panelTarget = panelIndex ?? (touch ? focus : null);
  const panelItem = panelTarget != null ? (items[panelTarget] ?? null) : null;
  const showPanel = panelItem != null && (touch || hovering);
  const placements = useMemo(
    () =>
      items.map((_, i) => {
        let d = i - pos;
        if (n > 4) {
          if (d > n / 2) d -= n;
          if (d < -n / 2) d += n;
        }
        return { style: place(d, spacing), a: Math.abs(d) };
      }),
    [items, n, pos, spacing],
  );

  if (n === 0) return null;

  return (
    <div
      className="carousel-showcase"
      onMouseLeave={() => {
        hoveringRef.current = false;
        setHovering(false);
        if (!touch) setPanelIndex(null);
        start();
      }}
    >
      <div
        className={`carousel-stage${dragging ? " is-dragging" : ""}${reduced ? " is-reduced" : ""}`}
        ref={stageRef}
        aria-roledescription="carousel"
        aria-label="활동 대표 사진"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(Math.round(targetRef.current) + 1);
          if (e.key === "ArrowLeft") go(Math.round(targetRef.current) - 1);
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div className="carousel-dots" aria-hidden>
          {items.map((it, i) => (
            <i key={it.id} className={i === focus ? "on" : ""} />
          ))}
        </div>
        {items.map((it, i) => {
          const { style, a } = placements[i] ?? { style: {}, a: 9 };
          return (
            <button
              key={it.id}
              type="button"
              className={`carousel-card${i === focus ? " is-focus" : ""}`}
              style={style}
              tabIndex={a < 2.5 ? 0 : -1}
              aria-label={`${it.title} · ${it.dept} · ${it.instagramUrl ? "인스타그램에서 보기" : "자세히 보기"}`}
              onMouseEnter={() => {
                hoveringRef.current = true;
                setHovering(true);
                targetRef.current = i;
                if (Math.abs(i - posRef.current) > n / 2) posRef.current += Math.sign(i - posRef.current) * n;
                kick();
                setPanelIndex(i);
                stop();
              }}
              onFocus={() => {
                go(i);
                setPanelIndex(i);
                setHovering(true);
              }}
              onClick={() => onCardClick(i)}
            >
              {it.coverFileId ? (
                // eslint-disable-next-line @next/next/no-img-element -- 드라이브 중계 경로라 next/image 최적화 대상이 아님
                <img src={`/api/img/${it.coverFileId}?w=800`} alt="" loading={a <= 1 ? "eager" : "lazy"} draggable={false} />
              ) : (
                <span className="carousel-ph" style={{ background: `linear-gradient(160deg, color-mix(in srgb, ${DEPT_VAR[it.dept]} 70%, white), ${DEPT_VAR[it.dept]})` }} aria-hidden>
                  {it.type}
                </span>
              )}
              <span className="carousel-badge">
                <DeptBadge dept={it.dept} />
              </span>
            </button>
          );
        })}
        <div className="carousel-nav" onPointerDown={(e) => e.stopPropagation()}>
          <button type="button" onClick={() => go(Math.round(targetRef.current) - 1)} aria-label="이전 활동">
            ‹
          </button>
          <button type="button" onClick={() => go(Math.round(targetRef.current) + 1)} aria-label="다음 활동">
            ›
          </button>
        </div>
      </div>

      <aside className={`carousel-panel${showPanel ? " show" : ""}`} aria-live="polite">
        {panelItem && (
          <>
            <p className="k">
              <span>{panelItem.dept}</span>
              <span>·</span>
              <span>{panelItem.type}</span>
            </p>
            <h2>{panelItem.title}</h2>
            <div className="carousel-meta">
              <span>{formatShortDate(panelItem.date)}</span>
              {panelItem.participants != null && <span>{panelItem.participants}명 참여</span>}
              <span>사진 · {panelItem.author}</span>
            </div>
            {panelItem.bodyExcerpt && <p className="body">{panelItem.bodyExcerpt}</p>}
            {panelItem.instagramUrl ? (
              <a className="carousel-cta" href={panelItem.instagramUrl} target="_blank" rel="noopener noreferrer">
                인스타그램에서 보기 <span aria-hidden>↗</span>
              </a>
            ) : (
              <Link className="carousel-cta" href={`/activities/${panelItem.id}`}>
                자세히 보기 <span aria-hidden>→</span>
              </Link>
            )}
            <p className="hint">{touch ? "사진을 한 번 더 누르면 열려요." : "사진을 누르면 바로 열려요."}</p>
          </>
        )}
      </aside>
    </div>
  );
}
