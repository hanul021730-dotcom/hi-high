"use client";
// SCR-P03 활동 아카이브 — 대표 사진 캐러셀 (FN-P09a). 데이터는 props로만 받는다(fetch · repo 호출 없음).
// 움직임(휠 · 드래그 · 키보드 · 자동 이동 · 호버 확대 · 터치 두 번 탭)은 승인 시안 activities-carousel.html의 render()를 옮긴 것.
// 카드 위에는 제목 · 날짜를 겹쳐 쓰지 않는다(운영진 피드백, 기능명세서 v2.8). 설명은 호버 설명 카드 · 아래 패널에만.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { DEPT_CLASS, DeptBadge } from "@/components/common";
import { formatShortDate } from "@/lib/format";
import type { ActivityType, Dept } from "@/lib/schemas/common";
import { cardStyle, cardTabIndex, descLeft, nearestPos, normalizeIndex, spacingFor, visibleIndices, wrapDistance } from "./carousel-math";

export type CarouselItem = {
  id: string;
  title: string;
  dept: Dept;
  type: ActivityType;
  /** YYYY-MM-DD */
  date: string;
  author: string;
  participants: number | null;
  /** 후기 앞 120자 */
  excerpt: string;
  coverFileId: string | null;
  instagramUrl: string | null;
};

const AUTOPLAY_MS = 3800; // 0이면 자동 이동 없음
const EASE = 0.14; // 프레임마다 남은 거리의 비율만큼 이동
const DRAG_PX_PER_STEP = 180;
const WHEEL_STEP = 60;
const ARRIVED = 0.05; // 가운데 "도착" 판정 — 이때부터 호버 확대
const DESC_MEDIA = "(min-width: 821px)"; // 이 폭부터 호버 설명 카드를 쓴다(globals.css .carousel-desc와 같은 기준)

type Api = { go: (t: number) => void; center: (i: number) => void; hover: (i: number) => void; leave: () => void; start: () => void; stop: () => void };

export function ActivityCarousel({ items }: { items: CarouselItem[] }) {
  const n = items.length;
  const router = useRouter();
  const stageRef = useRef<HTMLDivElement>(null);
  const descRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef(new Map<number, HTMLButtonElement>());
  const api = useRef<Api | null>(null);

  // 움직임 상태는 ref에 둔다(매 프레임 setState 하지 않는다). React 상태는 가운데 항목 · 호버 표시 여부뿐.
  const pos = useRef(0);
  const target = useRef(0);
  const hoverIdx = useRef<number | null>(null);
  const hovering = useRef(false);
  const dragging = useRef(false);
  const dragMoved = useRef(false);
  const dragStart = useRef({ x: 0, pos: 0 });
  const raf = useRef(0);
  const touch = useRef(false);
  const reduced = useRef(false);
  const wide = useRef(true); // 호버 설명을 붙일 만큼 넓은 화면인가

  const [focus, setFocus] = useState(0);
  const [hovShown, setHovShown] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isTouch, setIsTouch] = useState(false);
  const [stageWidth, setStageWidth] = useState(1180); // SSR 기본값, 마운트 후 실제 폭
  // 마운트 전(SSR · 하이드레이션)에만 React가 카드 style을 준다. 그 뒤로는 render()가 el.style을 직접 쓰고 React는 손대지 않는다
  // (React가 style prop을 다시 쓰면 프레임 중간 · 호버 확대 상태를 덮어쓴다).
  const [mounted, setMounted] = useState(false);
  // 사진은 가운데 ±1만 요청하고, 한 번 요청한 건 그대로 둔다(FN-P09a 성능).
  const [loaded, setLoaded] = useState<ReadonlySet<number>>(() => new Set(n ? [0, normalizeIndex(1, n), normalizeIndex(-1, n)] : []));

  /** 원근 배치: 중심 거리 d에 따라 x · 크기 · 회전 · 높이 · 블러 · 투명도. */
  const render = useCallback(() => {
    const stage = stageRef.current;
    if (!stage || !n) return;
    const spacing = spacingFor(stage.clientWidth);
    const hov = !touch.current && wide.current && hoverIdx.current !== null && Math.abs(pos.current - target.current) < ARRIVED;
    const f = normalizeIndex(Math.round(pos.current), n);
    cardRefs.current.forEach((el, i) => {
      const st = cardStyle(wrapDistance(i, pos.current, n), { spacing, hovered: hov, isHovered: hov && i === f });
      el.style.transform = st.transform;
      el.style.filter = st.filter;
      el.style.opacity = st.opacity;
      el.style.zIndex = st.zIndex;
    });
    if (descRef.current) descRef.current.style.left = `${descLeft(stage.clientWidth)}px`;
    setFocus((prev) => (prev === f ? prev : f));
    setHovShown((prev) => (prev === hov ? prev : hov));
    const near = [f, normalizeIndex(f + 1, n), normalizeIndex(f - 1, n)];
    setLoaded((prev) => (near.every((i) => prev.has(i)) ? prev : new Set([...prev, ...near])));
  }, [n]);

  // 새로 마운트된 카드(가상화 창 이동)에도 바로 위치를 준다.
  useLayoutEffect(() => {
    render();
  });

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !n) return;
    touch.current = window.matchMedia("(hover: none)").matches;
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wideQuery = window.matchMedia(DESC_MEDIA);
    wide.current = wideQuery.matches;
    const onWide = (e: MediaQueryListEvent) => {
      wide.current = e.matches;
      render();
    };
    wideQuery.addEventListener("change", onWide);
    setIsTouch(touch.current);

    let timer: ReturnType<typeof setInterval> | null = null;
    const tick = () => {
      raf.current = 0;
      const diff = target.current - pos.current;
      if (Math.abs(diff) < 0.002) {
        pos.current = target.current;
        render();
        return;
      }
      pos.current += diff * (reduced.current ? 1 : EASE);
      render();
      raf.current = requestAnimationFrame(tick);
    };
    const animate = () => {
      if (!raf.current) raf.current = requestAnimationFrame(tick);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    const go = (t: number) => {
      hoverIdx.current = null;
      target.current = normalizeIndex(t, n);
      pos.current = nearestPos(pos.current, target.current, n);
      animate();
    };
    const start = () => {
      stop();
      if (!AUTOPLAY_MS || reduced.current || touch.current || n < 3) return;
      timer = setInterval(() => {
        if (!hovering.current && !dragging.current) go(Math.round(target.current) + 1);
      }, AUTOPLAY_MS);
    };
    const center = (i: number) => {
      target.current = i;
      pos.current = nearestPos(pos.current, i, n);
      animate();
    };
    const hover = (i: number) => {
      if (touch.current || dragging.current) return;
      hovering.current = true;
      hoverIdx.current = i;
      center(i);
      stop();
    };
    const leave = () => {
      hovering.current = false;
      hoverIdx.current = null;
      render();
      start();
    };
    api.current = { go, center, hover, leave, start, stop };

    let wheelAcc = 0;
    const onWheel = (e: WheelEvent) => {
      const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      wheelAcc += dx;
      if (Math.abs(wheelAcc) > WHEEL_STEP) {
        go(Math.round(target.current) + Math.sign(wheelAcc));
        wheelAcc = 0;
      }
      e.preventDefault();
    };
    const onResize = () => {
      setStageWidth(stage.clientWidth);
      render();
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("resize", onResize);
    setStageWidth(stage.clientWidth);
    const mountRaf = requestAnimationFrame(() => setMounted(true));
    pos.current = 0;
    target.current = 0;
    render();
    start();
    return () => {
      stop();
      cancelAnimationFrame(mountRaf);
      if (raf.current) cancelAnimationFrame(raf.current);
      raf.current = 0;
      stage.removeEventListener("wheel", onWheel);
      window.removeEventListener("resize", onResize);
      wideQuery.removeEventListener("change", onWide);
      api.current = null;
    };
  }, [n, render]);

  // 드래그(마우스 · 터치). 포인터 캡처 대신 window에서 받아 카드 click이 그대로 살아 있게 한다.
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    dragging.current = true;
    dragMoved.current = false;
    dragStart.current = { x: e.clientX, pos: pos.current };
    setIsDragging(true);
    api.current?.stop();
    const move = (ev: globalThis.PointerEvent) => {
      if (!dragging.current) return;
      const dx = ev.clientX - dragStart.current.x;
      if (Math.abs(dx) > 6) dragMoved.current = true;
      pos.current = dragStart.current.pos - dx / DRAG_PX_PER_STEP;
      render();
    };
    const end = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      if (!dragging.current) return;
      dragging.current = false;
      setIsDragging(false);
      api.current?.go(Math.round(pos.current));
      setTimeout(() => (dragMoved.current = false), 0);
      api.current?.start();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      api.current?.go(Math.round(target.current) + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      api.current?.go(Math.round(target.current) - 1);
    }
  };

  const open = (it: CarouselItem) => {
    if (it.instagramUrl) window.open(it.instagramUrl, "_blank", "noopener,noreferrer");
    else router.push(`/activities/${it.id}`);
  };

  const onCardClick = (i: number) => {
    if (dragMoved.current) return;
    const it = items[i];
    if (!it) return;
    // 폰: 가운데가 아닌 카드 첫 탭 = 가운데로, 둘째 탭 = 열기
    if (touch.current && normalizeIndex(Math.round(pos.current), n) !== i) {
      api.current?.center(i);
      return;
    }
    open(it);
  };

  if (!n) return null;
  const cur = items[focus] ?? items[0]!;
  const visible = visibleIndices(focus, n);
  // 첫 그리기(SSR · 하이드레이션 전)에만 가운데 항목 기준 스타일을 인라인으로 준다. 마운트 뒤에는 undefined → render()가 전담.
  const initialStyle = (i: number): CSSProperties | undefined => {
    if (mounted) return undefined;
    const st = cardStyle(wrapDistance(i, focus, n), { spacing: spacingFor(stageWidth), hovered: false, isHovered: false });
    return { transform: st.transform, filter: st.filter, opacity: st.opacity, zIndex: st.zIndex };
  };

  return (
    <div className="carousel">
      <div
        ref={stageRef}
        className={`carousel-stage${isDragging ? " dragging" : ""}`}
        role="group"
        aria-roledescription="carousel"
        aria-label="활동 대표 사진"
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onMouseLeave={() => api.current?.leave()}
      >
        <div className="carousel-counter" aria-live="polite">
          {focus + 1} / {n}
        </div>
        {visible.map((i) => {
          const it = items[i]!;
          const d = wrapDistance(i, focus, n);
          const isFocus = i === focus;
          const showImg = Boolean(it.coverFileId) && loaded.has(i);
          return (
            <button
              key={it.id}
              type="button"
              ref={(el) => {
                if (el) cardRefs.current.set(i, el);
                else cardRefs.current.delete(i);
              }}
              className={`carousel-card${isFocus ? " is-focus" : ""}`}
              style={initialStyle(i)}
              tabIndex={cardTabIndex(d)}
              aria-label={`${it.title} · ${it.dept} · ${it.instagramUrl ? "인스타그램에서 보기" : "자세히 보기"}`}
              aria-current={isFocus ? "true" : undefined}
              onMouseEnter={() => api.current?.hover(i)}
              onFocus={() => api.current?.center(i)}
              onClick={() => onCardClick(i)}
            >
              <span className={`carousel-ph ${DEPT_CLASS[it.dept]}`} aria-hidden>
                {it.type}
              </span>
              {showImg && (
                // eslint-disable-next-line @next/next/no-img-element -- 드라이브 중계 경로(/api/img)라 next/image 최적화 대상이 아님
                <img src={`/api/img/${it.coverFileId}?w=800`} alt="" loading={Math.abs(d) <= 1 ? "eager" : "lazy"} draggable={false} />
              )}
              <span className="carousel-badge">
                <DeptBadge dept={it.dept} />
              </span>
            </button>
          );
        })}
        {n > 1 && (
          <div className="carousel-nav">
            <button type="button" aria-label="이전 활동" onClick={() => api.current?.go(Math.round(target.current) - 1)}>
              ‹
            </button>
            <button type="button" aria-label="다음 활동" onClick={() => api.current?.go(Math.round(target.current) + 1)}>
              ›
            </button>
          </div>
        )}
        {/* PC 호버: 확대된 사진 오른쪽에 붙는 설명 */}
        <div ref={descRef} className={`carousel-desc${hovShown ? " show" : ""}`} aria-live="polite" aria-hidden={!hovShown}>
          <Description item={cur} />
        </div>
      </div>
      {/* 폰 · 호버 없는 기기: 가운데 활동의 패널을 항상 표시 */}
      <aside className="carousel-panel" aria-live="polite">
        <Description item={cur} />
        <p className="carousel-hint">{isTouch ? "사진을 한 번 더 누르면 열려요." : "사진을 누르면 바로 열려요."}</p>
      </aside>
    </div>
  );
}

function Description({ item }: { item: CarouselItem }) {
  return (
    <>
      <p className="carousel-k">
        <span>{item.dept}</span>
        <span aria-hidden>·</span>
        <span>{item.type}</span>
      </p>
      <h2>{item.title}</h2>
      <p className="carousel-meta">
        {formatShortDate(item.date)}
        {item.participants != null ? ` · ${item.participants}명 참여` : ""} · 사진 {item.author}
      </p>
      {item.excerpt && <p className="carousel-body">{item.excerpt}</p>}
      {item.instagramUrl ? (
        <a className="carousel-cta" href={item.instagramUrl} target="_blank" rel="noopener noreferrer">
          인스타그램에서 보기 <span aria-hidden>↗</span>
        </a>
      ) : (
        <Link className="carousel-cta" href={`/activities/${item.id}`}>
          자세히 보기 <span aria-hidden>→</span>
        </Link>
      )}
    </>
  );
}
