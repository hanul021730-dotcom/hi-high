"use client";
// SCR-P01 부서 소개 (레퍼런스: anfalova.art 작업 과정 구간).
// 화면에 붙은 무대 가운데 봉사부 · 문화부 · 홍보부가 크게 세 줄로 있고, 스크롤하면 차례로
//   ① 해당 부서 글자가 초록 붓글씨로 한 글자씩 바뀌고(시간 기반 전환)
//   ② 해당 부서 카드가 아래에서 기울어진 채 올라와 똑바로 서고, 다음 부서로 넘어가면 위로 빠져나간다(스크롤 위치를 보간해서 따라감).
// 카드에는 부서 소개 · 하는 일 · 혜택 · 활동 · 링크가 들어간다. 모션 줄이기 · 스크립트 실패 시에는 카드가 차례로 쌓인 정적 화면.
import Link from "next/link";
import { useEffect, useRef } from "react";
import type { Team } from "@/components/landing/team-desk";
import styles from "./team-chapters.module.css";

const LABEL: Record<Team["tint"], string> = { volunteer: "VOLUNTEER", culture: "CULTURE", promo: "PROMOTION" };
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => 1 - Math.pow(1 - v, 3);

function Letters({ text }: { text: string }) {
  return Array.from(text).map((ch, i) => (
    <span key={i} style={{ "--i": i } as React.CSSProperties}>
      {ch}
    </span>
  ));
}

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
    let anim = 0;
    let active = -2;

    /** 구간 진행도 → 단계 s(-0.25 ~ n). 카드 i는 s가 i~i+1일 때 차례. */
    const measure = () => {
      const r = section.getBoundingClientRect();
      const run = Math.max(1, section.offsetHeight - window.innerHeight);
      return clamp01(-r.top / run) * (n + 0.25) - 0.25;
    };
    const paint = (s: number) => {
      cards.forEach((card, i) => {
        const q = s - i;
        const last = i === n - 1;
        const enter = ease(clamp01((q + 0.05) / 0.4)); // 올라와 똑바로 서기
        const leave = last ? 0 : ease(clamp01((q - 0.78) / 0.42)); // 다음 카드가 올 때 위로 빠지기
        const y = (1 - enter) * 115 - leave * 125;
        const rot = (1 - enter) * -8 + leave * 6;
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
              <span className={styles.plain}>
                <Letters text={team.name} />
              </span>
              <span className={styles.script}>
                <Letters text={team.name} />
              </span>
            </span>
          ))}
        </div>
        <div className={styles.cards}>
          {teams.map((team, i) => (
            <article key={team.name} className={styles.card} data-card aria-labelledby={`team-${team.tint}`}>
              <p className={styles.index}>
                0{i + 1} / {LABEL[team.tint]}
              </p>
              <h3 id={`team-${team.tint}`} className={styles.lead}>
                <span className={styles.srOnly}>{team.name}: </span>
                {team.description}
              </h3>
              <p className={styles.role}>{team.story.role}</p>
              <p className={styles.perk}>
                <b>혜택</b> {team.story.perk}
              </p>
              <div className={styles.foot}>
                <ul className={styles.list}>
                  {team.story.highlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                {team.link &&
                  (team.link.external ? (
                    <a className={styles.pill} href={team.link.href} target="_blank" rel="noopener noreferrer">
                      {team.link.label}
                    </a>
                  ) : (
                    <Link className={styles.pill} href={team.link.href}>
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
