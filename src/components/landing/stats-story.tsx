"use client";
// SCR-P01 홈 지표 인포그래픽 (FN-P02): 운영 기간 · 운영 기수 / 현재 활동 회원 · 누적 활동 회원.
// 스크롤 진행도(--p, 0~1)에 맞춰 그래픽과 숫자가 바뀌고, 위로 올리면 되돌아간다. 화면 고정 없음.
// 서버 렌더와 모션 줄이기에서는 --p=1(최종 정보)로 보인다. 값이 0이면 '집계 중'.
import { useEffect, useRef } from "react";
import styles from "./stats-story.module.css";

type Props = {
  foundedYear: number;
  currentYear: number;
  term: number;
  members: number;
  total: number;
};

const PENDING = "집계 중";
const DOTS = 64;
const PEOPLE = 30;

/** 시드 고정 의사 난수(렌더마다 같은 자리). */
function rand(seed: number) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const dotStyle = Array.from({ length: DOTS }, (_, i) => {
  const angle = i * 2.39996;
  const r = 3.1 * Math.sqrt(i + 0.6);
  return {
    "--sx": ((rand(i + 1) - 0.5) * 92).toFixed(2),
    "--sy": ((rand(i + 101) - 0.5) * 92).toFixed(2),
    "--ex": (Math.cos(angle) * r).toFixed(2),
    "--ey": (Math.sin(angle) * r).toFixed(2),
    "--d": ((i % 9) * 0.035).toFixed(3),
  } as React.CSSProperties;
});

export function StatsStory({ foundedYear, currentYear, term, members, total }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const years = foundedYear ? Math.max(0, currentYear - foundedYear) : 0;
  const reelStart = Math.max(1, term - 29);
  const reel = term ? Array.from({ length: term - reelStart + 1 }, (_, i) => reelStart + i) : [];

  useEffect(() => {
    const el = root.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const items = Array.from(el.querySelectorAll<HTMLElement>("[data-story]"));
    const counters = items.map((item) => Array.from(item.querySelectorAll<HTMLElement>("[data-count]")));
    let frame = 0;
    const update = () => {
      frame = 0;
      const vh = window.innerHeight;
      const span = vh * (window.innerWidth < 700 ? 0.42 : 0.55);
      items.forEach((item, i) => {
        const top = item.getBoundingClientRect().top;
        const raw = Math.min(1, Math.max(0, (vh * 0.9 - top) / span));
        const p = raw * raw * (3 - 2 * raw);
        item.style.setProperty("--p", p.toFixed(4));
        for (const c of counters[i] ?? []) {
          const from = Number(c.dataset.from ?? 0);
          const to = Number(c.dataset.count);
          const value = Math.round(from + (to - from) * p);
          c.textContent = c.dataset.locale ? value.toLocaleString("ko-KR") : String(value);
        }
      });
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
    };
  }, []);

  return (
    <div className={styles.story} ref={root}>
      <div className={`${styles.group} ${styles.first}`}>
        <section className={styles.period} data-story aria-label="운영 기간">
          <h3 className={styles.label}>운영 기간</h3>
          <p className={styles.value}>
            {foundedYear ? (
              <>
                <span data-count={years}>{years}</span>
                <small>년</small>
              </>
            ) : (
              <span className={styles.pending}>{PENDING}</span>
            )}
          </p>
          {foundedYear > 0 && (
            <>
              <div className={styles.track} aria-hidden>
                <span className={styles.rail} />
                <span className={styles.fill} />
                {years <= 40 &&
                  Array.from({ length: years + 1 }, (_, i) => (
                    <span key={i} className={styles.tick} style={{ "--t": years ? i / years : 1 } as React.CSSProperties} />
                  ))}
                <span className={styles.head} />
              </div>
              <p className={styles.range}>
                {foundedYear}—<span data-count={currentYear} data-from={foundedYear}>{currentYear}</span>
              </p>
            </>
          )}
        </section>

        <section className={styles.term} data-story aria-label="운영 기수">
          <h3 className={styles.label}>운영 기수</h3>
          <p className={styles.value}>
            {term ? (
              <>
                <span className={styles.odometer} style={{ "--steps": reel.length - 1 } as React.CSSProperties}>
                  <span className={styles.reel} aria-hidden>
                    {reel.map((n) => (
                      <span key={n}>{n}</span>
                    ))}
                  </span>
                  <span className={styles.sr}>{term}</span>
                </span>
                <small>기</small>
              </>
            ) : (
              <span className={styles.pending}>{PENDING}</span>
            )}
          </p>
        </section>
      </div>

      <div className={`${styles.group} ${styles.second}`}>
        <section className={styles.members} data-story aria-label="현재 활동 회원">
          <h3 className={styles.label}>현재 활동 회원</h3>
          <p className={styles.value}>
            {members ? (
              <>
                <span data-count={members} data-locale="1">
                  {members.toLocaleString("ko-KR")}
                </span>
                <small>명</small>
              </>
            ) : (
              <span className={styles.pending}>{PENDING}</span>
            )}
          </p>
          <div className={styles.swarm} aria-hidden>
            {dotStyle.map((style, i) => (
              <span key={i} className={styles.dot} style={style} />
            ))}
          </div>
        </section>

        <section className={styles.total} data-story aria-label="누적 활동 회원">
          <h3 className={styles.label}>누적 활동 회원</h3>
          <p className={styles.value}>
            {total ? (
              <>
                <span data-count={total} data-locale="1">
                  {total.toLocaleString("ko-KR")}
                </span>
                <small>명</small>
              </>
            ) : (
              <span className={styles.pending}>{PENDING}</span>
            )}
          </p>
          <div className={`${styles.people}${total ? "" : ` ${styles.idle}`}`} aria-hidden>
            {Array.from({ length: PEOPLE }, (_, i) => (
              <svg key={i} viewBox="0 0 24 32" className={styles.person} style={{ "--i": i } as React.CSSProperties}>
                <circle cx="12" cy="8" r="5.2" />
                <path d="M2.5 30.5v-5.2c0-5.4 4.2-9.3 9.5-9.3s9.5 3.9 9.5 9.3v5.2z" />
              </svg>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
