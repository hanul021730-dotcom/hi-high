"use client";
// SCR-P01 부서 소개 (레퍼런스: anfalova.art 작업 과정 구간).
// 화면에 붙는 무대 하나에서 차례로:
//   ⓪ 도입: 연두 바탕 가운데 "Our Teams" 제목. 반 화면 정도 스크롤하는 동안 제목이 살짝 올라가며 흐려지고,
//      바탕이 포레스트 그린으로 바뀐 뒤 영어 부서명 세 줄과 첫 카드가 아래에서 24px 올라오며 나타난다.
//   ① 부서별: 해당 영어 부서명만 라임색 이탤릭 세리프(나머지는 세이지 산세리프, 시간 기반 교차 전환),
//      카드는 아래에서 기울어진 채 올라와 서고(봉사부 왼쪽 · 문화부 오른쪽 · 홍보부 왼쪽) 다음 부서로 가면 위로 빠진다.
// 스크롤을 막지 않고 위치만 보간해서 따라간다(휠 단위로 끊기지 않음). 모션 줄이기 · 스크립트 실패 시에는 정적 화면.
import Link from "next/link";
import { useEffect, useRef } from "react";
import type { Team } from "@/components/landing/team-desk";
import styles from "./team-chapters.module.css";

const ENGLISH: Record<Team["tint"], string> = { volunteer: "Volunteer", culture: "Culture", promo: "Public Relations" };
const INTRO = 0.5; // 도입 전환 구간(화면 높이 배수)
const STEP = 0.9; // 부서 하나당 스크롤(화면 높이 배수)
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => 1 - Math.pow(1 - v, 3);

export function TeamChapters({ teams, intro }: { teams: Team[]; intro: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const track = root.current;
    const section = track?.closest<HTMLElement>("[data-tone]");
    if (!track || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cards = Array.from(track.querySelectorAll<HTMLElement>("[data-card]"));
    const words = Array.from(track.querySelectorAll<HTMLElement>("[data-word]"));
    const n = cards.length;
    let target = 0;
    let shown = 0;
    let anim = 0;
    let active = -2;

    /** 무대가 화면에 붙은 뒤 내려간 거리(화면 높이 배수, 붙기 전에는 음수) */
    const measure = () => -track.getBoundingClientRect().top / window.innerHeight;
    const paint = (d: number) => {
      const i = clamp01(d / INTRO); // 도입 진행(제목 흐려짐 · 바탕 바뀜)
      const k = ease(clamp01((d - INTRO * 0.45) / (INTRO * 0.55))); // 부서명 · 첫 카드 등장
      const s = (d - INTRO) / STEP; // 부서 단계(0부터)
      track.style.setProperty("--i", i.toFixed(4));
      track.style.setProperty("--k", k.toFixed(4));
      cards.forEach((card, idx) => {
        const q = s - idx;
        const side = idx % 2 === 0 ? 1 : -1;
        const enter = idx === 0 ? 1 : ease(clamp01((q + 0.1) / 0.36));
        const leave = idx === n - 1 ? 0 : ease(clamp01((q - 0.78) / 0.42));
        // 첫 카드는 도입 끝에 24px 올라오며 나타나고, 나머지는 아래에서 기울어진 채 올라온다
        const y = idx === 0 ? `${((1 - k) * 24).toFixed(2)}px` : `${((1 - enter) * 115).toFixed(2)}vh`;
        const lift = leave * 125;
        const rot = ((1 - enter) * -8 + leave * 6) * side;
        card.style.transform = `translate3d(0, calc(${y} - ${lift.toFixed(2)}vh), 0) rotate(${rot.toFixed(2)}deg)`;
        const shownAmount = idx === 0 ? k : enter;
        card.style.opacity = (shownAmount * (1 - leave * 0.6)).toFixed(3);
        card.toggleAttribute("data-current", shownAmount > 0.6 && leave < 0.4);
      });
      const now = k < 0.3 ? -1 : Math.max(0, Math.min(n - 1, Math.floor(s + 0.05)));
      if (now !== active) {
        active = now;
        words.forEach((w, idx) => w.toggleAttribute("data-active", idx === now));
        if (now < 0) delete track.dataset.side;
        else track.dataset.side = now % 2 === 0 ? "left" : "right";
      }
      // 바깥 구역 바탕 · 진행 바 색도 포레스트로 맞춘다
      const tone = i > 0.5 ? "forest" : "leaf";
      if (section && section.dataset.tone !== tone) section.dataset.tone = tone;
    };
    const animate = () => {
      anim = 0;
      const gap = target - shown;
      shown = Math.abs(gap) < 0.0004 ? target : shown + gap * 0.12;
      paint(shown);
      if (shown !== target) anim = requestAnimationFrame(animate);
    };
    const onScroll = () => {
      target = measure();
      if (!anim) anim = requestAnimationFrame(animate);
    };
    try {
      target = shown = measure();
      paint(shown);
      track.setAttribute("data-ready", "");
    } catch (error) {
      console.warn("team stage init failed", error);
      return;
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(anim);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (section) section.dataset.tone = "leaf";
    };
  }, []);

  return (
    <div ref={root} className={styles.track} style={{ "--n": teams.length } as React.CSSProperties}>
      <div className={styles.stage}>
        <div className={styles.intro}>{intro}</div>
        <div className={styles.words} aria-hidden>
          {teams.map((team) => (
            <span key={team.name} className={styles.word} data-word>
              <span className={styles.sans}>{ENGLISH[team.tint]}</span>
              <span className={styles.serif}>{ENGLISH[team.tint]}</span>
            </span>
          ))}
        </div>
        <div className={styles.cards}>
          {teams.map((team, i) => (
            <article key={team.name} className={styles.card} data-card data-side={i % 2 === 0 ? "left" : "right"} aria-labelledby={`team-${team.tint}`}>
              <p className={styles.index}>
                <span>0{i + 1}</span> {team.name} · {ENGLISH[team.tint]}
              </p>
              <h3 id={`team-${team.tint}`} className={styles.title}>
                {team.description}
              </h3>
              <p className={styles.body}>{team.story.role}</p>
              <div className={styles.perk}>
                <b>혜택</b>
                <p>{team.story.perk}</p>
              </div>
              <div className={styles.foot}>
                <ul className={styles.tags} aria-label={`${team.name} 주요 활동`}>
                  {team.story.highlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                {team.link &&
                  (team.link.external ? (
                    <a className={styles.button} href={team.link.href} target="_blank" rel="noopener noreferrer">
                      {team.link.label}
                    </a>
                  ) : (
                    <Link className={styles.button} href={team.link.href}>
                      {team.link.label}
                    </Link>
                  ))}
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
