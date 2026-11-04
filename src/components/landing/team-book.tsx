"use client";
// SCR-P01 부서 소개 (FN-P01): 책상 위 보드북. 표지를 열면 부서마다 한 펼침면(왼쪽 활동 사진 · 오른쪽 손글씨 제목과 설명).
// 넘기기: 페이지 클릭 · 이전/다음 · 키보드 좌우 · 스와이프. 넓은 화면은 CSS 3D, 좁은 화면은 한 장씩 넘기는 카드.
// 참고한 형식: Hello Monday "How to Talk to White Kids about Racism"(WebGL 책) — 여기서는 패키지 없이 CSS 3D로.
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import styles from "./team-book.module.css";

export type Team = {
  name: string;
  tint: "volunteer" | "culture" | "promo";
  description: string;
  count: number | null;
  photos: { id: string; title: string }[];
  photoCaption: string;
  link: { href: string; label: string; external?: boolean } | null;
};

type Props = { teams: Team[]; about: string; applyUrl: string };

const TILT = { x: 16, y: 0 };

function Squiggle() {
  return (
    <svg className={styles.squiggle} viewBox="0 0 220 18" aria-hidden="true" preserveAspectRatio="none">
      <path d="M3 12c18-8 30 6 48-1s30-9 48 0 30 7 48-1 30-8 48 1 14 4 20 2" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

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

function PhotoPage({ team }: { team: Team }) {
  const photos = team.photos.slice(0, 3);
  return (
    <div className={`${styles.page} ${styles.left}`} data-tint={team.tint} data-empty={photos.length ? undefined : ""}>
      {photos.length ? (
        <div className={styles.collage} data-count={photos.length}>
          {photos.map((photo) => (
            <figure key={photo.id} className={styles.polaroid}>
              <span className={styles.tape} aria-hidden="true" />
              {/* 공개 활동 대표 사진(이미지 중계 API). 자르지 않고 원본 비율. 3D로 숨겨진 면은 지연 로딩이 안 깨어나서 바로 불러온다. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/img/${photo.id}?w=400`} alt={photo.title} draggable={false} />
            </figure>
          ))}
        </div>
      ) : (
        <p className={styles.bigWord} aria-hidden="true">
          {team.name}
        </p>
      )}
      <p className={styles.caption}>{team.photoCaption}</p>
    </div>
  );
}

function TextPage({ team }: { team: Team }) {
  return (
    <div className={`${styles.page} ${styles.right}`} data-tint={team.tint}>
      <h3 className={styles.hand}>
        {team.name}
        <Squiggle />
      </h3>
      <p className={styles.body}>{team.description}</p>
      {team.count !== null && team.count > 0 && (
        <p className={styles.count}>
          지금까지 <strong>{team.count}</strong>번의 활동을 기록했어요.
        </p>
      )}
      {team.link && <ActionLink link={team.link} className={styles.action} />}
    </div>
  );
}

export function TeamBook({ teams, about, applyUrl }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const book = useRef<HTMLDivElement>(null);
  const swipe = useRef<number | null>(null);
  const [page, setPage] = useState(0);
  const [moving, setMoving] = useState<number | null>(null);

  // 넘길 장(leaf): 앞면은 오른쪽 페이지, 뒷면은 넘긴 뒤 왼쪽 페이지가 된다.
  const leaves: { front: ReactNode; back: ReactNode; label: string }[] = [];
  leaves.push({
    label: "표지",
    front: (
      <div className={`${styles.page} ${styles.cover}`}>
        <p className={styles.coverSmall}>HI-HIGH</p>
        <p className={styles.coverTitle}>
          우리 부서
          <br />
          이야기
        </p>
        <p className={styles.coverHint}>눌러서 펼쳐 보세요</p>
      </div>
    ),
    back: <PhotoPage team={teams[0]!} />,
  });
  teams.forEach((team, i) => {
    const next = teams[i + 1];
    leaves.push({
      label: team.name,
      front: <TextPage team={team} />,
      back: next ? (
        <PhotoPage team={next} />
      ) : (
        <div className={`${styles.page} ${styles.left} ${styles.closing}`}>
          <p className={styles.hand}>함께할래요?</p>
          <p className={styles.body}>{about}</p>
        </div>
      ),
    });
  });
  leaves.push({
    label: "함께하기",
    front: (
      <div className={`${styles.page} ${styles.right} ${styles.closing}`}>
        <p className={styles.hand}>
          다음 페이지는
          <br />
          당신과 함께
          <Squiggle />
        </p>
        <ActionLink link={{ href: applyUrl, label: "활동 신청하기", external: true }} className={styles.action} />
      </div>
    ),
    back: (
      <div className={`${styles.page} ${styles.cover} ${styles.backCover}`}>
        <p className={styles.coverSmall}>HI-HIGH</p>
      </div>
    ),
  });

  const total = leaves.length;
  const labels = ["표지", ...teams.map((t) => t.name), "함께하기", "뒷표지"];
  const go = useCallback(
    (next: number) => {
      const target = Math.max(0, Math.min(total, next));
      if (target === page) return;
      setMoving(target > page ? page : target);
      setPage(target);
    },
    [page, total],
  );

  useEffect(() => {
    if (moving === null) return;
    const t = window.setTimeout(() => setMoving(null), 950);
    return () => window.clearTimeout(t);
  }, [moving, page]);

  // 마우스를 따라 책이 살짝 기운다(모션 줄이기 · 터치 화면은 끔).
  useEffect(() => {
    const el = stage.current;
    const b = book.current;
    if (!el || !b) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !window.matchMedia("(hover: hover)").matches) return;
    let frame = 0;
    const onMove = (event: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = (event.clientX - r.left) / r.width - 0.5;
      const y = (event.clientY - r.top) / r.height - 0.5;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        b.style.setProperty("--tilt-x", `${TILT.x - y * 7}deg`);
        b.style.setProperty("--tilt-y", `${x * 9}deg`);
      });
    };
    const onLeave = () => {
      b.style.setProperty("--tilt-x", `${TILT.x}deg`);
      b.style.setProperty("--tilt-y", `${TILT.y}deg`);
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  const shift = page === 0 ? -0.5 : page === total ? 0.5 : 0;

  return (
    <div className={styles.wrap}>
      <div
        ref={stage}
        className={styles.stage}
        tabIndex={0}
        role="group"
        aria-roledescription="책"
        aria-label={`하이하이 부서 소개 책, ${labels[page]}`}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") go(page + 1);
          if (event.key === "ArrowLeft") go(page - 1);
        }}
        onPointerDown={(event) => {
          swipe.current = event.clientX;
        }}
        onPointerUp={(event) => {
          if (swipe.current === null) return;
          const dx = event.clientX - swipe.current;
          swipe.current = null;
          if (Math.abs(dx) > 40) go(page + (dx < 0 ? 1 : -1));
        }}
      >
        <div ref={book} className={styles.book} style={{ "--shift": shift } as CSSProperties}>
          {leaves.map((leaf, i) => {
            const flipped = i < page;
            const z = moving === i ? total + 2 : flipped ? i + 1 : total - i;
            return (
              <div key={leaf.label + i} className={styles.leaf} data-flipped={flipped || undefined} style={{ zIndex: z }} aria-hidden={!(i === page || i === page - 1)}>
                <div className={`${styles.face} ${styles.front}`} onClick={() => !flipped && go(i + 1)}>
                  {leaf.front}
                </div>
                <div className={`${styles.face} ${styles.back}`} onClick={() => flipped && go(i)}>
                  {leaf.back}
                </div>
              </div>
            );
          })}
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

      {/* 좁은 화면: 한 부서씩 옆으로 넘기는 펼침면 */}
      <ol className={styles.mobile} aria-label="하이하이 부서 소개">
        {teams.map((team) => (
          <li key={team.name} className={styles.sheet}>
            <PhotoPage team={team} />
            <TextPage team={team} />
          </li>
        ))}
      </ol>
    </div>
  );
}
