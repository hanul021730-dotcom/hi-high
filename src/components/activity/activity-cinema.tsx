"use client";
// SCR-P03 활동 시네마 (FN-P09 · P10): 불이 꺼진 극장에서 휘어진 스크린처럼 늘어선 활동 화면을 드래그 · 휠 · 방향키로 넘긴다.
// 화면엔 제목을 쓰지 않고, 가운데 화면을 누르면 그 화면이 커지며 자리 잡고 제목 · 글 · 사진이 열린다.
// 구석의 "활동 나가기"로 첫 화면으로. 참고한 형식: mathiasadolfsson.dev(휘어진 스크린 캐러셀). 패키지 없이 CSS 3D + requestAnimationFrame.
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { liftCurtain } from "@/lib/cinema-curtain";
import { formatKoreanDate, toParagraphs } from "@/lib/format";
import type { Dept } from "@/lib/schemas/common";
import styles from "./activity-cinema.module.css";

export type CinemaItem = {
  id: string;
  title: string;
  dept: Dept;
  type: string;
  date: string;
  author: string;
  participants: number | null;
  body: string;
  instagramUrl: string | null;
  photos: { src: string; alt: string }[];
  /** 스크린에 띄울 대표 사진(가벼운 크기) */
  poster?: string | null;
};

const RADIUS = 1700; // 스크린이 감긴 원통 반지름(px)
const GAP = 36; // 화면 사이 간격(px)
const two = (n: number) => String(n).padStart(2, "0");
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function ActivityCinema({ items, preview = false }: { items: CinemaItem[]; preview?: boolean }) {
  const router = useRouter();
  const n = items.length;
  const stage = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const detailRef = useRef<HTMLDivElement>(null);
  const posterRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);

  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState(0); // 첫 진입 카운터 0 → 100
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);
  const opening = useRef(false);
  const closing = useRef(false);

  // 움직임: 현재 위치(pos)가 목표(target)를 부드럽게 따라간다
  const motion = useRef({ pos: -3, target: -3, step: 400, last: 0, settleAt: 0, dragging: false });

  /* ── 페이지 잠금 · 첫 진입 연출 ── */
  useEffect(() => {
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    // 메뉴에서 퍼진 검은 막을 걷는다(시네마도 검은 화면이라 이어져 보인다)
    const lift = requestAnimationFrame(() => liftCurtain());
    return () => {
      cancelAnimationFrame(lift);
      root.style.overflow = before;
    };
  }, []);

  useEffect(() => {
    const fast = reducedMotion();
    const start = performance.now();
    const length = fast ? 0 : 900;
    let raf = 0;
    const tick = (now: number) => {
      const t = length ? Math.min(1, (now - start) / length) : 1;
      setLoaded(Math.round((1 - Math.pow(1 - t, 3)) * 100));
      if (t < 1) raf = requestAnimationFrame(tick);
      else {
        setReady(true);
        motion.current.target = 0; // 화면들이 오른쪽에서 흘러 들어온다
        if (fast) motion.current.pos = 0;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  /* ── 스크린 배치: 볼록한 원통 위에 화면을 감는다 ── */
  useEffect(() => {
    const m = motion.current;
    let raf = 0;
    let lastIndex = -1;
    const measure = () => {
      const w = cards.current[0]?.offsetWidth ?? 360;
      m.step = w + GAP;
    };
    measure();
    window.addEventListener("resize", measure);
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - (m.last || now)) / 1000) || 0.016;
      m.last = now;
      // 입력이 멈추면 가장 가까운 화면에 맞춘다
      if (!m.dragging && m.settleAt && now > m.settleAt) {
        m.target = clamp(Math.round(m.target), 0, n - 1);
        m.settleAt = 0;
      }
      const follow = 1 - Math.pow(0.0009, dt); // 프레임 속도와 무관한 감쇠
      m.pos += (m.target - m.pos) * follow;
      if (Math.abs(m.target - m.pos) < 0.0005) m.pos = m.target;
      const stepDeg = ((m.step / RADIUS) * 180) / Math.PI;
      for (let i = 0; i < n; i++) {
        const el = cards.current[i];
        if (!el) continue;
        const d = i - m.pos;
        const phi = d * stepDeg;
        const visible = Math.abs(phi) < 75;
        el.style.visibility = visible ? "visible" : "hidden";
        if (!visible) continue;
        el.style.transform = `translate(-50%, -50%) translateZ(${-RADIUS}px) rotateY(${phi.toFixed(3)}deg) translateZ(${RADIUS}px)`;
        el.style.setProperty("--dim", Math.min(0.78, Math.abs(d) * 0.4).toFixed(3));
      }
      const current = clamp(Math.round(m.pos), 0, n - 1);
      if (current !== lastIndex) {
        lastIndex = current;
        setIndex(current);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
    };
  }, [n]);

  const go = useCallback(
    (to: number) => {
      const m = motion.current;
      m.target = clamp(to, 0, n - 1);
      m.settleAt = 0;
    },
    [n],
  );

  /* ── 상세 열기 · 닫기: 누른 화면이 포스터 자리로 날아간다(FLIP) ── */
  const openAt = (i: number) => {
    if (closing.current || open !== null) return;
    opening.current = true;
    setOpen(i);
  };

  useLayoutEffect(() => {
    if (open === null || !opening.current) return;
    opening.current = false;
    const fast = reducedMotion();
    const from = cards.current[open]?.getBoundingClientRect();
    const poster = posterRef.current;
    if (from && poster && !fast) {
      const to = poster.getBoundingClientRect();
      poster.animate(
        [
          {
            transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`,
          },
          { transform: "none" },
        ],
        { duration: 900, easing: "cubic-bezier(0.7, 0, 0.2, 1)" },
      );
    }
    textRef.current?.animate(
      [
        { opacity: 0, transform: "translateY(24px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: fast ? 0 : 600, delay: fast ? 0 : 650, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "backwards" },
    );
    detailRef.current?.focus({ preventScroll: true });
  }, [open]);

  const close = useCallback(() => {
    if (open === null || closing.current) return;
    closing.current = true;
    const fast = reducedMotion();
    const poster = posterRef.current;
    const to = cards.current[open]?.getBoundingClientRect();
    textRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: fast ? 0 : 200, fill: "forwards" });
    const done = () => {
      closing.current = false;
      const i = open;
      setOpen(null);
      requestAnimationFrame(() => cards.current[i]?.focus({ preventScroll: true }));
    };
    if (!poster || !to || fast) return done();
    detailRef.current?.scrollTo({ top: 0 });
    const from = poster.getBoundingClientRect();
    const anim = poster.animate(
      [
        { transform: "none" },
        {
          transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width}, ${to.height / from.height})`,
        },
      ],
      { duration: 700, delay: 120, easing: "cubic-bezier(0.7, 0, 0.2, 1)", fill: "forwards" },
    );
    anim.onfinish = done;
  }, [open]);

  /* ── 나가기: 화면이 왼쪽으로 흘러가며 꺼진 뒤 첫 화면으로 ── */
  const leave = () => {
    if (leaving) return;
    setLeaving(true);
    motion.current.target = n + 2;
    motion.current.settleAt = 0;
    window.setTimeout(() => router.push("/"), reducedMotion() ? 0 : 650);
  };

  /* ── 입력: 휠 · 드래그 · 방향키 ── */
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      if (open !== null) return;
      event.preventDefault();
      const m = motion.current;
      const unit = event.deltaMode === 1 ? 32 : 1;
      const delta = (Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY) * unit;
      m.target = clamp(m.target + delta / (m.step * 1.1), -0.4, n - 0.6);
      m.settleAt = performance.now() + 160;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [n, open]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (open !== null) {
        if (event.key === "Escape") close();
        return;
      }
      const m = motion.current;
      if (event.key === "ArrowRight") go(Math.round(m.target) + 1);
      if (event.key === "ArrowLeft") go(Math.round(m.target) - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close, go]);

  const drag = useRef<{ x: number; start: number; moved: boolean; lastX: number; lastT: number; v: number } | null>(null);
  const onPointerDown = (event: React.PointerEvent) => {
    if (event.button !== 0 || open !== null) return;
    drag.current = { x: event.clientX, start: motion.current.target, moved: false, lastX: event.clientX, lastT: event.timeStamp, v: 0 };
  };
  const onPointerMove = (event: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = event.clientX - d.x;
    if (!d.moved && Math.abs(dx) < 6) return;
    if (!d.moved) {
      d.moved = true;
      motion.current.dragging = true;
      stage.current?.setPointerCapture(event.pointerId);
    }
    const m = motion.current;
    const now = event.timeStamp;
    d.v = (event.clientX - d.lastX) / Math.max(1, now - d.lastT);
    d.lastX = event.clientX;
    d.lastT = now;
    m.target = clamp(d.start - (dx / m.step) * 1.15, -0.4, n - 0.6);
  };
  const onPointerUp = (event: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const m = motion.current;
    if (!d.moved) {
      // 누른 화면: 가운데면 열고, 옆이면 가운데로 데려온다
      const card = (event.target as Element).closest<HTMLElement>("[data-index]");
      if (!card) return;
      const i = Number(card.dataset.index);
      if (i === clamp(Math.round(m.pos), 0, n - 1)) openAt(i);
      else go(i);
      return;
    }
    m.dragging = false;
    m.target = clamp(m.target - (d.v * 260) / m.step, 0, n - 1); // 놓을 때 속도만큼 더 흘러간다
    m.settleAt = event.timeStamp + 60;
  };

  const item = open === null ? null : items[open];

  return (
    <div className={styles.cinema} data-ready={ready || undefined} data-leaving={leaving || undefined}>
      <button type="button" className={styles.exit} onClick={leave}>
        활동 나가기
      </button>
      <p className={styles.brand}>HI-HIGH ARCHIVE</p>

      {n === 0 ? (
        <p className={styles.empty}>아직 공개된 활동이 없어요.</p>
      ) : (
        <div
          ref={stage}
          className={styles.stage}
          role="region"
          aria-roledescription="캐러셀"
          aria-label="하이하이 활동. 좌우 화살표 키나 드래그로 넘기고, 가운데 화면을 누르면 열려요."
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={(event) => {
            drag.current = null;
            motion.current.dragging = false;
            motion.current.settleAt = event.timeStamp;
          }}
        >
          <div className={styles.rail}>
            {items.map((it, i) => {
              const src = it.poster ?? it.photos[0]?.src;
              return (
                <button
                  key={it.id}
                  ref={(el) => {
                    cards.current[i] = el;
                  }}
                  type="button"
                  className={styles.screen}
                  data-index={i}
                  data-current={i === index || undefined}
                  aria-label={`${it.title} 열기`}
                  tabIndex={i === index ? 0 : -1}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      openAt(i);
                    }
                  }}
                >
                  {src ? (
                    // eslint-disable-next-line @next/next/no-img-element -- 공개 활동 대표 사진(이미지 중계 API), 원본 비율 그대로
                    <img src={src} alt="" draggable={false} loading={Math.abs(i) < 5 ? "eager" : "lazy"} />
                  ) : (
                    <span className={styles.noPhoto}>{two(i + 1)}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {n > 0 && (
        <div className={styles.hud} aria-live="polite">
          <span className={styles.counter}>
            {ready ? two(index + 1) : String(loaded).padStart(3, "0")}
            {ready && <small> / {two(n)}</small>}
          </span>
          <span className={styles.hint}>{ready ? "드래그하거나 휠을 굴려 넘기고, 가운데 화면을 눌러 열어 보세요" : "Loading"}</span>
        </div>
      )}
      {preview && <p className={styles.preview}>디자인 시범 화면 · 기존 공개 사진과 임시 글</p>}

      {item && (
        <div ref={detailRef} className={styles.detail} role="dialog" aria-modal="true" aria-label={item.title} tabIndex={-1}>
          <button type="button" className={styles.back} onClick={close}>
            목록으로
          </button>
          <div className={styles.detailInner}>
            <div ref={posterRef} className={styles.poster}>
              {(item.poster ?? item.photos[0]?.src) && (
                // eslint-disable-next-line @next/next/no-img-element -- 공개 활동 대표 사진. 스크린에 이미 뜬 크기를 그대로 써서 날아오는 동안 비지 않게
                <img src={item.poster ?? item.photos[0]?.src ?? ""} alt={item.photos[0]?.alt ?? ""} draggable={false} />
              )}
            </div>
            <div ref={textRef} className={styles.text}>
              <p className={styles.meta}>
                <span>{item.dept}</span>
                <span>{item.type}</span>
                <span>{formatKoreanDate(item.date)}</span>
                {item.participants ? <span>{item.participants}명 참여</span> : null}
              </p>
              <h1 className={styles.title}>{item.title}</h1>
              <div className={styles.body}>
                {toParagraphs(item.body).map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
              {item.photos.length > 1 && (
                <ul className={styles.photos} aria-label="활동 사진">
                  {item.photos.slice(1).map((photo) => (
                    <li key={photo.src}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- 공개 활동 사진(이미지 중계 API) */}
                      <img src={photo.src} alt={photo.alt} loading="lazy" />
                    </li>
                  ))}
                </ul>
              )}
              <div className={styles.links}>
                <a href={`/activities/${item.id}`}>이 글만 따로 보기</a>
                {item.instagramUrl && (
                  <a href={item.instagramUrl} target="_blank" rel="noopener noreferrer">
                    인스타그램에서 보기
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
