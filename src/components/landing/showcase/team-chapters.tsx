"use client";
// SCR-P01 부서 소개 (레퍼런스: anfalova.art 작업 과정 구간).
// ⓪ 머리말(Our Teams) 위로 밝은 무대 판이 아래에서 올라와 덮고(둥근 모서리가 펴짐), 부서 이름 세 줄이 떠오른다.
// ① 스크롤하면 차례로 해당 부서 이름이 진한 초록 + 살짝 기울어지고(나머지는 흐린 초록), 시간 기반 전환
// ② 해당 부서 카드가 아래에서 기울어진 채 올라와 똑바로 서고(봉사부 왼쪽 · 문화부 오른쪽 · 홍보부 왼쪽), 다음 부서로 넘어가면 위로 빠진다.
// 카드: 한 줄 소개(제목) · 하는 일(본문) · 혜택(둥근 테두리 상자) · 활동 태그. 스크롤 위치는 보간해서 따라가 끊기지 않는다.
// 모션 줄이기 · 스크립트 실패 시에는 카드가 차례로 쌓인 정적 화면.
import { useEffect, useRef } from "react";
import type { Team } from "@/components/landing/team-desk";
import styles from "./team-chapters.module.css";

const LABEL: Record<Team["tint"], string> = { volunteer: "VOLUNTEER", culture: "CULTURE", promo: "PROMOTION" };
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => 1 - Math.pow(1 - v, 3);

export function TeamChapters({ teams }: { teams: Team[] }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = root.current;
    if (!section || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cards = Array.from(section.querySelectorAll<HTMLElement>("[data-card]"));
    const words = Array.from(section.querySelectorAll<HTMLElement>("[data-word]"));
    const n = cards.length;
    let target = 0;
    let shown = 0;
    let enterTarget = 0;
    let enterShown = 0;
    let anim = 0;
    let active = -2;

    /** 구간 진행도 → 단계 s(-0.25 ~ n). 카드 i는 s가 i~i+1일 때 차례. */
    const measure = () => {
      const r = section.getBoundingClientRect();
      const run = Math.max(1, section.offsetHeight - window.innerHeight);
      return clamp01(-r.top / run) * (n + 0.25) - 0.25;
    };
    /** 무대 판이 올라오는 정도(0: 화면 아래 → 1: 화면에 꽉 참) */
    const measureEnter = () => clamp01(1 - section.getBoundingClientRect().top / window.innerHeight);
    const paintEnter = (e: number) => section.style.setProperty("--e", e.toFixed(4));
    const paint = (s: number) => {
      cards.forEach((card, i) => {
        const q = s - i;
        const last = i === n - 1;
        const enter = ease(clamp01((q + 0.1) / 0.36)); // 올라와 똑바로 서기
        const leave = last ? 0 : ease(clamp01((q - 0.78) / 0.42)); // 다음 카드가 올 때 위로 빠지기
        const dir = i % 2 === 0 ? 1 : -1; // 왼쪽 카드는 왼쪽으로, 오른쪽 카드는 오른쪽으로 기울어 올라온다
        const y = (1 - enter) * 115 - leave * 125;
        const rot = ((1 - enter) * -8 + leave * 6) * dir;
        card.style.transform = `translate3d(0, ${y.toFixed(2)}vh, 0) rotate(${rot.toFixed(2)}deg)`;
        card.style.opacity = (enter * (1 - leave * 0.6)).toFixed(3);
        card.toggleAttribute("data-current", enter > 0.6 && leave < 0.4);
      });
      const now = s < -0.05 ? -1 : Math.min(n - 1, Math.floor(s + 0.05));
      if (now !== active) {
        active = now;
        words.forEach((w, i) => w.toggleAttribute("data-active", i === now));
      }
    };
    const animate = () => {
      anim = 0;
      const gap = target - shown;
      shown = Math.abs(gap) < 0.0005 ? target : shown + gap * 0.11;
      const egap = enterTarget - enterShown;
      enterShown = Math.abs(egap) < 0.0005 ? enterTarget : enterShown + egap * 0.14;
      paint(shown);
      paintEnter(enterShown);
      if (shown !== target || enterShown !== enterTarget) anim = requestAnimationFrame(animate);
    };
    const onScroll = () => {
      target = measure();
      enterTarget = measureEnter();
      if (!anim) anim = requestAnimationFrame(animate);
    };
    try {
      target = shown = measure();
      enterTarget = enterShown = measureEnter();
      paint(shown);
      paintEnter(enterShown);
      section.setAttribute("data-ready", "");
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
    };
  }, []);

  return (
    <div ref={root} className={styles.track} style={{ "--n": teams.length } as React.CSSProperties}>
      <div className={styles.stage}>
        <div className={styles.words} aria-hidden>
          {teams.map((team) => (
            <span key={team.name} className={styles.word} data-word>
              {team.name}
            </span>
          ))}
        </div>
        <div className={styles.cards}>
          {teams.map((team, i) => (
            <article key={team.name} className={styles.card} data-card data-side={i % 2 === 0 ? "left" : "right"} aria-labelledby={`team-${team.tint}`}>
              <p className={styles.index}>
                <span>0{i + 1}</span> {team.name} · {LABEL[team.tint]}
              </p>
              <h3 id={`team-${team.tint}`} className={styles.title}>
                {team.description}
              </h3>
              <p className={styles.body}>{team.story.role}</p>
              <div className={styles.perk}>
                <b>혜택</b>
                <p>{team.story.perk}</p>
              </div>
              <ul className={styles.tags} aria-label={`${team.name} 주요 활동`}>
                {team.story.highlights.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
