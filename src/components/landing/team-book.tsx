"use client";
// SCR-P01 부서 소개 (FN-P01): 책상 위에 놓인 동아리 잡지(진). 표지를 열면 부서마다 한 펼침면
// (왼쪽 찢은 색종이 위에 테이프로 붙인 활동 사진 · 오른쪽 부서 이름 · 하는 일 · 했던 활동 · 혜택 티켓).
// 넘기기: 책장을 잡고 끌기 · 페이지 클릭 · 이전/다음 · 키보드 좌우. 책 두께 · 넘길 때 그늘과 드리운 그림자 · 마우스 따라 기우는 카메라.
// 넓은 화면은 CSS 3D(패키지 없음), 좁은 화면은 부서 카드를 옆으로 넘긴다.
// 참고한 형식: Hello Monday "How to Talk to White Kids about Racism"(WebGL 책), 하이하이 일일호프 포스터(콜라주 진).
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import styles from "./team-book.module.css";

export type Team = {
  name: string;
  tint: "volunteer" | "culture" | "promo";
  description: string;
  count: number | null;
  photos: { id: string; title: string }[];
  story: { english: string; role: string; highlights: readonly string[]; perk: string };
  link: { href: string; label: string; external?: boolean } | null;
};

type Props = { teams: Team[]; about: string; applyUrl: string };

const THICK = 5; // 한 장(여러 쪽 묶음) 두께(px)
const LIFT = 36; // 넘기는 동안 들리는 높이(px)
const STIFF = 95; // 스프링 세기
const DAMP = 17.5; // 스프링 감쇠
const PEEK = 11; // 마우스를 올리면 모서리가 들리는 각도

const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(" ");
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const two = (n: number) => String(n).padStart(2, "0");

function ActionLink({ link, className }: { link: NonNullable<Team["link"]>; className?: string }) {
  const stop = (event: React.SyntheticEvent) => event.stopPropagation();
  return link.external ? (
    <a className={className} href={link.href} target="_blank" rel="noopener noreferrer" onClick={stop} onPointerDown={stop}>
      {link.label}
    </a>
  ) : (
    <Link className={className} href={link.href} onClick={stop} onPointerDown={stop}>
      {link.label}
    </Link>
  );
}

/** 테이프로 붙인 사진 한 장. 원본 비율 그대로(카드뉴스 글자가 잘리지 않게). */
function Print({ id, alt, caption }: { id: string; alt: string; caption: string }) {
  return (
    <figure className={styles.print}>
      <span className={styles.tape} aria-hidden="true" />
      {/* 공개 활동 대표 사진(이미지 중계 API). 3D로 숨겨진 면은 지연 로딩이 안 깨어나서 바로 불러온다. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/api/img/${id}?w=600`} alt={alt} draggable={false} />
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

function Meta({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <p className={styles.meta}>
      <span>{left}</span>
      <span>{right}</span>
    </p>
  );
}

function Folio({ n }: { n?: number }) {
  return n === undefined ? null : <span className={styles.folio}>P. {two(n)}</span>;
}

/* ── 왼쪽: 콜라주 ───────────────────── */
function PhotoPage({ team, chapter, folio }: { team: Team; chapter: number; folio?: number }) {
  const photos = team.photos.slice(0, 3);
  return (
    <div className={cx(styles.page, styles.collagePage)} data-tint={team.tint} data-empty={photos.length ? undefined : ""}>
      <Meta left={`Dept. ${two(chapter)}`} right={team.story.english} />
      <div className={styles.collage} data-count={photos.length}>
        {photos.length ? (
          photos.map((photo, i) => <Print key={photo.id} id={photo.id} alt={photo.title} caption={`${two(i + 1)} ${photo.title}`} />)
        ) : (
          <p className={styles.emptyWord} aria-hidden="true">
            {team.name}
          </p>
        )}
      </div>
      <Folio n={folio} />
    </div>
  );
}

/* ── 오른쪽: 기사 ───────────────────── */
function TextPage({ team, chapter, folio }: { team: Team; chapter: number; folio?: number }) {
  return (
    <div className={styles.page} data-tint={team.tint}>
      <Meta left="HI-HIGH 부서 소개" right={team.count ? `활동 기록 ${team.count}건` : `No. ${two(chapter)}`} />
      <h3 className={styles.display}>{team.name}</h3>
      <p className={styles.english}>{team.story.english}</p>
      <p className={styles.deck}>{team.description}</p>
      <p className={styles.body}>{team.story.role}</p>
      <ul className={styles.labels} aria-label={`${team.name}이 했던 활동`}>
        {team.story.highlights.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <div className={styles.ticket}>
        <span className={styles.ticketSide} aria-hidden="true">
          Perk
        </span>
        <p>{team.story.perk}</p>
      </div>
      {team.link && <ActionLink link={team.link} className={styles.action} />}
      <Folio n={folio} />
    </div>
  );
}

/** 표지 도장: 둥근 글씨 띠 + 가운데 로고 */
function Stamp() {
  const ring = useId().replace(/:/g, "");
  return (
    <div className={styles.stamp} aria-hidden="true">
      <svg viewBox="0 0 120 120">
        <defs>
          <path id={ring} d="M60,60 m-45,0 a45,45 0 1,1 90,0 a45,45 0 1,1 -90,0" />
        </defs>
        <circle className={styles.stampRim} cx="60" cy="60" r="57" />
        <circle className={styles.stampCore} cx="60" cy="60" r="33" />
        <text className={styles.stampText}>
          <textPath href={`#${ring}`}>HI-HIGH · DEPT GUIDE · VOL. 01 ·</textPath>
        </text>
      </svg>
      <Image loading="eager" className={styles.stampLogo} src="/images/hihigh-original-hand.png" alt="" width={60} height={56} />
    </div>
  );
}

type Leaf = { front: ReactNode; back: ReactNode; label: string; kind?: "cover" | "last" };

export function TeamBook({ teams, about, applyUrl }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const book = useRef<HTMLDivElement>(null);
  const castR = useRef<HTMLSpanElement>(null);
  const castL = useRef<HTMLSpanElement>(null);
  const shadowL = useRef<HTMLSpanElement>(null);
  const leafEls = useRef<(HTMLDivElement | null)[]>([]);

  // 넘길 장(leaf): 앞면은 오른쪽 페이지, 뒷면은 넘긴 뒤 왼쪽 페이지가 된다.
  const leaves: Leaf[] = [];
  let folio = 1;
  leaves.push({
    label: "표지",
    kind: "cover",
    front: (
      <div className={cx(styles.page, styles.cover)}>
        <p className={styles.masthead}>HI-HIGH</p>
        <p className={styles.tagline}>Intercollegiate Volunteer and Bucket List Club</p>
        <Meta left="Vol. 01" right="Dept. Guide" />
        <p className={styles.coverTitle}>
          우리 부서
          <br />
          이야기
        </p>
        <Stamp />
        <div className={styles.contents}>
          <p className={styles.contentsLabel}>In this issue</p>
          <ol>
            {teams.map((team, i) => (
              <li key={team.name}>
                <span>{two(i + 1)}</span>
                <strong>{team.name}</strong>
                <em>{team.story.english}</em>
                <span>P. {two(i * 2 + 1)}</span>
              </li>
            ))}
          </ol>
        </div>
        <div className={styles.coverFoot}>
          <span className={styles.barcode} aria-hidden="true" />
          <span>No. 01 · Free</span>
        </div>
      </div>
    ),
    back: <PhotoPage team={teams[0]!} chapter={1} folio={folio++} />,
  });
  teams.forEach((team, i) => {
    const next = teams[i + 1];
    const textFolio = folio++;
    leaves.push({
      label: team.name,
      front: <TextPage team={team} chapter={i + 1} folio={textFolio} />,
      back: next ? (
        <PhotoPage team={next} chapter={i + 2} folio={folio++} />
      ) : (
        <div className={cx(styles.page, styles.closing)}>
          <Meta left="Epilogue" right="HI-HIGH" />
          <p className={styles.display}>함께할래요?</p>
          <p className={styles.body}>{about}</p>
          <Image loading="eager" className={styles.closingArt} src="/images/high-five-hands.png" alt="" width={360} height={203} />
          <Folio n={folio++} />
        </div>
      ),
    });
  });
  leaves.push({
    label: "함께하기",
    kind: "last",
    front: (
      <div className={cx(styles.page, styles.closing)}>
        <Meta left="Next" right="Join us" />
        <div className={cx(styles.ticket, styles.bigTicket)}>
          <span className={styles.ticketSide} aria-hidden="true">
            Admit one
          </span>
          <div>
            <p className={styles.ticketTitle}>
              다음 페이지는
              <br />
              당신과 함께
            </p>
            <p>활동 신청은 HI-HIGH 신청 사이트에서 받아요. 처음이어도 괜찮아요.</p>
            <ActionLink link={{ href: applyUrl, label: "활동 신청하기", external: true }} className={styles.action} />
          </div>
        </div>
        <Folio n={folio++} />
      </div>
    ),
    back: (
      <div className={cx(styles.page, styles.cover, styles.backCover)}>
        <Image loading="eager" className={styles.backLogo} src="/images/hihigh-original-hand.png" alt="" width={70} height={66} />
        <p className={styles.masthead}>HI-HIGH</p>
        <p className={styles.tagline}>다음 활동에서 만나요</p>
      </div>
    ),
  });

  const total = leaves.length;
  const labels = ["표지", ...teams.map((t) => t.name), "함께하기", "뒷표지"];

  /* ── 움직임 상태(렌더링과 분리, ref로 직접 그린다) ── */
  const [page, setPage] = useState(0);
  const [inView, setInView] = useState(false);
  const pageRef = useRef(0);
  const motion = useRef({
    cur: Array.from({ length: total }, () => 0),
    vel: Array.from({ length: total }, () => 0),
    target: Array.from({ length: total }, () => 0),
    startAt: Array.from({ length: total }, () => 0),
    dragging: null as number | null,
    peek: null as "left" | "right" | null,
    mouse: { x: 0, y: 0, tx: 0, ty: 0 },
    raf: 0,
    last: 0,
    reduced: false,
  });

  const draw = useCallback(() => {
    const m = motion.current;
    const b = book.current;
    if (!b) return;
    const n = total;
    // 펼친 정도: 표지를 연 만큼 왼쪽으로, 마지막 장을 넘긴 만큼 오른쪽으로
    const p0 = m.cur[0]! / 180;
    const pl = m.cur[n - 1]! / 180;
    const shift = -0.5 * (1 - p0) + 0.5 * pl;
    const open = 1 - Math.abs(shift) * 2;
    b.style.setProperty("--shift", shift.toFixed(4));
    b.style.setProperty("--rx", `${(33 - open * 7 - m.mouse.y * 6).toFixed(2)}deg`);
    b.style.setProperty("--ry", `${(m.mouse.x * 7).toFixed(2)}deg`);
    b.style.setProperty("--rz", `${(-9 + open * 6 + m.mouse.x * 1.5).toFixed(2)}deg`);
    shadowL.current?.style.setProperty("opacity", p0.toFixed(3));

    let castRight = { o: 0, w: 0, z: 0 };
    let castLeft = { o: 0, w: 0, z: 0 };
    for (let i = 0; i < n; i++) {
      const el = leafEls.current[i];
      if (!el) continue;
      const a = m.cur[i]!;
      const rad = (a * Math.PI) / 180;
      const s = Math.sin(rad);
      const c = Math.cos(rad);
      const z = (n - i) * THICK + ((i + 1) * THICK - (n - i) * THICK) * (a / 180) + s * LIFT;
      el.style.transform = `translateZ(${z.toFixed(2)}px) rotateY(${(-a).toFixed(2)}deg)`;
      el.style.setProperty("--shade", (0.42 * s).toFixed(3));
      el.style.setProperty("--sheen", (a < 90 ? Math.max(0, Math.sin(rad * 2)) * 0.55 : 0).toFixed(3));
      if (a > 0.4 && a < 179.6) {
        const o = s * 0.5;
        if (c > 0 && o > castRight.o) castRight = { o, w: c, z: (n - i - 1) * THICK + THICK / 2 + 0.8 };
        if (c <= 0 && o > castLeft.o) castLeft = { o, w: -c, z: i * THICK + THICK / 2 + 0.8 };
      }
    }
    for (const [ref, cast] of [
      [castR, castRight],
      [castL, castLeft],
    ] as const) {
      const el = ref.current;
      if (!el) continue;
      el.style.opacity = cast.o.toFixed(3);
      el.style.setProperty("--w", `${(cast.w * 100).toFixed(1)}%`);
      el.style.transform = `translateZ(${cast.z.toFixed(2)}px)`;
    }
  }, [total]);

  // 한 프레임: 스프링으로 각 장을 목표 각도로, 카메라는 마우스 쪽으로. 움직임이 멈추면 루프도 멈춘다.
  const kick = useCallback(() => {
    if (motion.current.raf) return;
    const step = (now: number) => {
      const m = motion.current;
      const dt = Math.min(0.032, (now - (m.last || now)) / 1000) || 0.016;
      m.last = now;
      let active = false;
      for (let i = 0; i < total; i++) {
        if (m.dragging === i) {
          active = true;
          continue;
        }
        if (now < m.startAt[i]!) {
          active = true;
          continue;
        }
        const target = m.target[i]!;
        let x = m.cur[i]!;
        let v = m.vel[i]!;
        if (m.reduced) {
          x = target;
          v = 0;
        } else {
          v += (STIFF * (target - x) - DAMP * v) * dt;
          x += v * dt;
          if (x < 0 || x > 180) {
            x = clamp(x, 0, 180);
            v = 0;
          }
          if (Math.abs(target - x) < 0.04 && Math.abs(v) < 0.6) {
            x = target;
            v = 0;
          } else active = true;
        }
        m.cur[i] = x;
        m.vel[i] = v;
      }
      // 카메라는 마우스를 천천히 따라간다
      const mo = m.mouse;
      mo.x += (mo.tx - mo.x) * Math.min(1, dt * 6);
      mo.y += (mo.ty - mo.y) * Math.min(1, dt * 6);
      if (Math.abs(mo.tx - mo.x) > 0.001 || Math.abs(mo.ty - mo.y) > 0.001) active = true;
      draw();
      m.raf = active ? requestAnimationFrame(step) : 0;
      if (!active) m.last = 0;
    };
    motion.current.raf = requestAnimationFrame(step);
  }, [draw, total]);


  const applyTargets = useCallback(() => {
    const m = motion.current;
    const p = pageRef.current;
    const now = performance.now();
    let order = 0;
    const indexes = [...Array(total).keys()];
    for (const i of indexes) {
      let t = i < p ? 180 : 0;
      if (m.peek === "right" && i === p && p < total) t = PEEK;
      if (m.peek === "left" && i === p - 1 && p > 0) t = 180 - PEEK;
      if (m.target[i] !== t) {
        const flipping = Math.abs(m.target[i]! - t) > 90;
        m.target[i] = t;
        m.startAt[i] = flipping ? now + order++ * 120 : now;
      }
    }
    kick();
  }, [kick, total]);

  const go = useCallback(
    (next: number) => {
      const target = clamp(next, 0, total);
      motion.current.peek = null;
      if (target === pageRef.current) return applyTargets();
      pageRef.current = target;
      setPage(target);
      applyTargets();
    },
    [applyTargets, total],
  );

  useLayoutEffect(() => {
    motion.current.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    draw();
  }, [draw]);

  useEffect(() => {
    const m = motion.current;
    return () => cancelAnimationFrame(m.raf);
  }, []);

  // 화면에 들어오면 책이 책상 위로 내려앉고, 표지 모서리를 한 번 들썩여 넘길 수 있다는 걸 알려 준다.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    let peekTimer = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setInView(true);
        io.disconnect();
        if (motion.current.reduced) return;
        peekTimer = window.setTimeout(() => {
          if (pageRef.current !== 0 || motion.current.peek) return;
          motion.current.peek = "right";
          applyTargets();
          peekTimer = window.setTimeout(() => {
            if (motion.current.peek === "right" && pageRef.current === 0) {
              motion.current.peek = null;
              applyTargets();
            }
          }, 650);
        }, 1300);
      },
      { threshold: 0.45 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      window.clearTimeout(peekTimer);
    };
  }, [applyTargets]);

  /* ── 끌어서 넘기기 ── */
  const drag = useRef<{ id: number; x0: number; side: "left" | "right"; leaf: number | null; start: number; moved: boolean; lastX: number; lastT: number } | null>(null);

  const sideOf = (target: EventTarget | null) => (target instanceof Element ? (target.closest("[data-side]")?.getAttribute("data-side") as "left" | "right" | null) : null);

  const onPointerDown = (event: React.PointerEvent) => {
    if (event.button !== 0) return;
    const side = sideOf(event.target);
    if (!side) return;
    const p = pageRef.current;
    const leaf = side === "right" ? (p < total ? p : null) : p > 0 ? p - 1 : null;
    drag.current = {
      id: event.pointerId,
      x0: event.clientX,
      side,
      leaf,
      start: leaf === null ? 0 : motion.current.cur[leaf]!,
      moved: false,
      lastX: event.clientX,
      lastT: performance.now(),
    };
  };

  const onPointerMove = (event: React.PointerEvent) => {
    const m = motion.current;
    const d = drag.current;
    if (!d) {
      if (event.pointerType !== "mouse") return;
      const r = stage.current?.getBoundingClientRect();
      if (r) {
        m.mouse.tx = clamp((event.clientX - r.left) / r.width - 0.5, -0.5, 0.5);
        m.mouse.ty = clamp((event.clientY - r.top) / r.height - 0.5, -0.5, 0.5);
      }
      const side = sideOf(event.target);
      if (side !== m.peek) {
        m.peek = side;
        applyTargets();
      } else kick();
      return;
    }
    if (d.leaf === null || event.pointerId !== d.id) return;
    const dx = event.clientX - d.x0;
    if (!d.moved) {
      if (Math.abs(dx) < 6) return;
      d.moved = true;
      stage.current?.setPointerCapture(event.pointerId);
      m.dragging = d.leaf;
      m.peek = null;
    }
    const width = leafEls.current[d.leaf]?.offsetWidth || 400;
    const now = performance.now();
    const angle = clamp(d.start - (dx / (width * 1.45)) * 180, 0, 180);
    const dtMs = Math.max(1, now - d.lastT);
    m.vel[d.leaf] = ((angle - m.cur[d.leaf]!) / dtMs) * 1000;
    m.cur[d.leaf] = angle;
    d.lastX = event.clientX;
    d.lastT = now;
    kick();
  };

  const onPointerUp = (event: React.PointerEvent, cancelled = false) => {
    const d = drag.current;
    drag.current = null;
    if (!d || event.pointerId !== d.id) return;
    const m = motion.current;
    if (!d.moved) {
      if (cancelled) return;
      go(pageRef.current + (d.side === "right" ? 1 : -1));
      return;
    }
    m.dragging = null;
    if (d.leaf === null) return;
    const a = m.cur[d.leaf]!;
    const v = m.vel[d.leaf]!;
    const toLeft = v > 260 ? true : v < -260 ? false : a > 90;
    const p = pageRef.current;
    const next = d.side === "right" ? (toLeft ? p + 1 : p) : toLeft ? p : p - 1;
    if (next === p) applyTargets();
    else go(next);
  };

  const onPointerLeave = () => {
    const m = motion.current;
    m.mouse.tx = 0;
    m.mouse.ty = 0;
    if (m.peek && !drag.current) {
      m.peek = null;
      applyTargets();
    } else kick();
  };

  return (
    <div ref={wrap} className={styles.wrap} data-in={inView || undefined}>
      <div
        ref={stage}
        className={styles.stage}
        tabIndex={0}
        role="group"
        aria-roledescription="책"
        aria-label={`하이하이 부서 소개 책, ${labels[page]}. 좌우 화살표 키로 넘겨요.`}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") go(pageRef.current + 1);
          if (event.key === "ArrowLeft") go(pageRef.current - 1);
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={(event) => onPointerUp(event, true)}
        onDragStart={(event) => event.preventDefault()}
        onPointerLeave={onPointerLeave}
      >
        <div className={styles.table}>
          <div ref={book} className={styles.book}>
            <span className={cx(styles.deskShadow, styles.deskShadowR)} aria-hidden="true" />
            <span ref={shadowL} className={cx(styles.deskShadow, styles.deskShadowL)} aria-hidden="true" />
            <span ref={castR} className={cx(styles.cast, styles.castR)} aria-hidden="true" />
            <span ref={castL} className={cx(styles.cast, styles.castL)} aria-hidden="true" />
            {leaves.map((leaf, i) => {
              const frontVisible = i === page;
              const backVisible = i === page - 1;
              return (
                <div
                  key={leaf.label + i}
                  ref={(el) => {
                    leafEls.current[i] = el;
                  }}
                  className={styles.leaf}
                  data-kind={leaf.kind}
                  style={{ "--rest": (total - i) * THICK } as CSSProperties}
                >
                  <div className={cx(styles.face, styles.front)} data-side="right" inert={!frontVisible} aria-hidden={!frontVisible}>
                    {leaf.front}
                    <span className={styles.shade} aria-hidden="true" />
                    <span className={styles.sheen} aria-hidden="true" />
                  </div>
                  <div className={cx(styles.face, styles.back)} data-side="left" inert={!backVisible} aria-hidden={!backVisible}>
                    {leaf.back}
                    <span className={styles.shade} aria-hidden="true" />
                  </div>
                  <span className={styles.edgeR} aria-hidden="true" />
                  <span className={styles.edgeB} aria-hidden="true" />
                  <span className={styles.edgeT} aria-hidden="true" />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className={styles.controls}>
        <button type="button" onClick={() => go(page - 1)} disabled={page === 0}>
          이전
        </button>
        <span aria-live="polite">{labels[page]}</span>
        <button type="button" onClick={() => go(page + 1)} disabled={page === total}>
          {page === 0 ? "펼치기" : "다음"}
        </button>
      </div>
      <p className={styles.hint}>책장을 잡고 옆으로 넘겨도 돼요</p>

      {/* 좁은 화면: 한 부서씩 옆으로 넘기는 펼침면 */}
      <ol className={styles.mobile} aria-label="하이하이 부서 소개">
        {teams.map((team) => (
          <li key={team.name} className={styles.sheet}>
            <PhotoPage team={team} chapter={teams.indexOf(team) + 1} />
            <TextPage team={team} chapter={teams.indexOf(team) + 1} />
          </li>
        ))}
      </ol>
    </div>
  );
}
