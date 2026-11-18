"use client";
// SCR-P01 홈 지표 (FN-P02) — D-02(2026-11-16) 기수 막대. 레퍼런스: One Page Love › metrics의 Solarix(제목 한 단어 강조 + 연두 막대).
// 왼쪽: "12기 동안 1,351명이 함께했어요" + 운영 기간 · 현재 활동 회원 · 지금 기수. 오른쪽: 기수마다 막대 하나(지금 기수만 짙게), 아래 연도 눈금.
// 움직임: 화면에 들어오면 1기부터 차례로 막대가 올라오고, 그 위 인원 숫자(38, 57 … 170)가 파도타기처럼 하나씩 튀어 올랐다 내려앉는다(한 번만).
// 스크립트가 없거나 모션 줄이기면 처음부터 다 보인다. 값이 없으면 '집계 중'.
// 데이터: Config term_member_counts(기수별 인원) · total_member_count · member_count · founded_year · current_term.
import { useEffect, useRef } from "react";
import styles from "./term-bars.module.css";

type Props = { foundedYear: number; currentYear: number; termCounts: number[]; total: string; members: number; term: number };

const fmt = (n: number) => n.toLocaleString("ko-KR");

export function TermBars({ foundedYear, currentYear, termCounts, total, members, term }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const max = Math.max(1, ...termCounts);
  const opYears = foundedYear > 0 ? Math.max(0, currentYear - foundedYear) : 0;
  // 연도 눈금: 한 해에 두 기수(1 · 2학기). 마지막 해는 기수가 하나만 있을 수 있다.
  const years = foundedYear > 0 ? Array.from({ length: Math.ceil(termCounts.length / 2) }, (_, i) => ({ year: foundedYear + i, span: Math.min(2, termCounts.length - i * 2) })) : [];

  useEffect(() => {
    const el = root.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    el.setAttribute("data-ready", "");
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          el.setAttribute("data-on", "");
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el.querySelector("[data-chart]") ?? el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={root} className={styles.wrap}>
      {/* D-02 2차: 스크롤이 멈추는 자리. 없으면 휴대폰(한 장씩 넘기는 스냅)에서 소개 문장 → 부서 소개로 바로 넘어가 막대를 건너뛴다 */}
      <span className={`snap-point ${styles.stop}`} data-snap="" aria-hidden />
      <div className={styles.copy}>
        <p className={styles.kicker}>{foundedYear > 0 ? `Since ${foundedYear}` : "Members"}</p>
        <h3 className={styles.title}>
          {total && total !== "0" ? (
            <>
              {term > 0 ? `${term}기 동안 ` : ""}
              <em>{/^\d+$/.test(total) ? `${fmt(Number(total))}명` : total}</em>이 함께했어요
            </>
          ) : (
            "함께한 사람들을 집계하고 있어요"
          )}
        </h3>
        <dl className={styles.facts}>
          <div>
            <dt>운영 기간</dt>
            <dd>{opYears > 0 ? `${opYears}년` : foundedYear > 0 ? "첫해" : "집계 중"}</dd>
          </div>
          <div>
            <dt>현재 활동 회원</dt>
            <dd>{members > 0 ? `${fmt(members)}명` : "집계 중"}</dd>
          </div>
          <div>
            <dt>지금 기수</dt>
            <dd>{term > 0 ? `${term}기` : "집계 중"}</dd>
          </div>
        </dl>
      </div>

      {termCounts.length > 0 && (
        <div className={styles.chart} data-chart>
          <ol className={styles.bars} style={{ "--n": termCounts.length } as React.CSSProperties} aria-label="기수별 인원">
            {termCounts.map((count, i) => (
              <li key={i} style={{ "--i": i, "--h": ((count / max) * 100).toFixed(2) } as React.CSSProperties} data-now={i === termCounts.length - 1 ? "" : undefined}>
                <b className={styles.count}>
                  {fmt(count)}
                  <span className={styles.srOnly}>명</span>
                </b>
                <i className={styles.bar} aria-hidden />
                <span className={styles.term}>
                  {i + 1}
                  <span className={styles.gi}>기</span>
                </span>
              </li>
            ))}
          </ol>
          {years.length > 0 && (
            <div className={styles.years} style={{ "--n": termCounts.length } as React.CSSProperties} aria-hidden>
              {years.map((y) => (
                <span key={y.year} style={{ gridColumn: `span ${y.span}` }}>
                  {y.year}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
