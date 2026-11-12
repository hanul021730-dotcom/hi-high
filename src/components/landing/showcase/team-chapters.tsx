"use client";
// SCR-P01 부서 소개 (레퍼런스: anfalova.art 작업 과정 구간).
// 화면에 붙는 무대 하나에서 차례로:
//   ⓪ 도입: 연두 바탕 가운데 "Our Teams" 제목. 반 화면 정도 스크롤하는 동안 제목이 살짝 올라가며 흐려지고,
//      바탕이 포레스트 그린으로 바뀐 뒤 영어 부서명 세 줄과 첫 카드가 아래에서 24px 올라오며 나타난다.
//   ② 끝: 마지막 카드 뒤 0.4화면 동안 내용이 흐려지며 바탕이 다음 구간(후기, sage) 색으로 바뀐다.
//   ① 부서별: 해당 영어 부서명만 라임색 이탤릭 세리프(나머지는 세이지 산세리프, 시간 기반 교차 전환),
//      영어 부서명은 카드가 없는 쪽 가운데에 서서 카드에 가려지지 않는다(2026-11-13). 그 아래에는 지금 부서의 활동 사진 석 장.
//      카드 오른쪽 위에는 그 부서 활동으로 가는 버튼.
//      카드는 아래에서 기울어진 채 올라와 서고(봉사부 왼쪽 · 문화부 오른쪽 · 홍보부 왼쪽) 다음 부서로 가면 위로 빠진다.
// 스크롤을 막지 않고 위치만 보간해서 따라간다(휠 단위로 끊기지 않음). 모션 줄이기 · 스크립트 실패 시에는 정적 화면.
import Link from "next/link";
import { useEffect, useRef } from "react";
import type { Team } from "@/components/landing/team-desk";
import styles from "./team-chapters.module.css";

const ENGLISH: Record<Team["tint"], string> = { volunteer: "Volunteer", culture: "Culture", promo: "Public Relations" };
const INTRO = 0.5; // 도입 전환 구간(화면 높이 배수)
const STEP = 0.9; // 부서 하나당 스크롤(화면 높이 배수)
const SETTLE = 0.3; // 카드가 다 올라와 선 뒤 멈추는 자리(부서 단계 안 위치, 화면 높이 배수)
const OUTRO = 0.4; // 마지막 카드 뒤 다음 구간 색으로 넘어가는 구간(화면 높이 배수)
const FOLLOW = 5; // 보여 주는 진행도가 스크롤을 쫓아가는 빠르기
const MAX_SPEED = 1.1; // 최대 빠르기(초당 화면 높이 배수). 한 장(0.9화면)이 넘어가는 데 약 1초.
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
    const strips = Array.from(track.querySelectorAll<HTMLElement>("[data-strip]"));
    const n = cards.length;
    let target = 0;
    let shown = 0;
    let anim = 0;
    let active = -2;

    /** 무대가 화면에 붙은 뒤 내려간 거리(화면 높이 배수, 붙기 전에는 음수) */
    // 화면 높이는 무대(100svh) 높이로 잰다. 휴대폰 주소창이 들어가고 나올 때 innerHeight가 바뀌어 진행도가 튀는 것을 막는다.
    const stage = track.firstElementChild as HTMLElement;
    let unit = stage.offsetHeight || window.innerHeight;
    const measure = () => -track.getBoundingClientRect().top / unit;
    // 자석 스크롤로 한 장씩 휙 넘어와도 카드는 부드럽게: 쫓아가는 빠르기(FOLLOW)와 최대 빠르기(MAX_SPEED)를 함께 둔다(프레임 수와 상관없이 같은 빠르기)
    let last = 0;
    const paint = (d: number) => {
      const i = clamp01(d / INTRO); // 도입 진행(제목 흐려짐 · 바탕 바뀜)
      const k = ease(clamp01((d - INTRO * 0.45) / (INTRO * 0.55))); // 부서명 · 첫 카드 등장
      const s = (d - INTRO) / STEP; // 부서 단계(0부터)
      const x = ease(clamp01((d - (INTRO + n * STEP - 0.1)) / OUTRO)); // 끝: 포레스트 → 다음 구간 색
      track.style.setProperty("--i", i.toFixed(4));
      track.style.setProperty("--x", x.toFixed(4));
      track.style.setProperty("--k", k.toFixed(4));
      cards.forEach((card, idx) => {
        const q = s - idx;
        const side = idx % 2 === 0 ? 1 : -1;
        const enter = idx === 0 ? 1 : ease(clamp01((q + 0.2) / 0.5));
        const leave = idx === n - 1 ? 0 : ease(clamp01((q - 0.78) / 0.42));
        // 첫 카드는 도입 끝에 24px 올라오며 나타나고, 나머지는 아래에서 기울어진 채 올라온다
        const y = idx === 0 ? `${((1 - k) * 24).toFixed(2)}px` : `${((1 - enter) * 90).toFixed(2)}vh`;
        const lift = leave * 105;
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
        strips.forEach((el) => el.toggleAttribute("data-active", Number(el.dataset.strip) === now));
        if (now < 0) delete track.dataset.side;
        else track.dataset.side = now % 2 === 0 ? "left" : "right";
      }
      // 바깥 구역 바탕 · 진행 바 색도 포레스트로 맞춘다
      const tone = x > 0.5 ? "sage" : i > 0.5 ? "forest" : "leaf";
      if (section && section.dataset.tone !== tone) section.dataset.tone = tone;
    };
    const animate = (now: number) => {
      anim = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      // 무대 밖(시작 전 · 끝난 뒤)은 화면이 같으니 그 구간을 천천히 지나가지 않는다. 멀리서 한 번에 넘어오면(뒤로 가기 ·
      // 위 구간이 접히며 위치가 당겨질 때 등) 마지막 한 장만큼만 움직여 보여 준다(몇 초씩 늦게 따라오지 않게).
      const lo = -0.05;
      const hi = INTRO + n * STEP + OUTRO;
      shown = Math.min(hi, Math.max(lo, shown));
      const goal = Math.min(hi, Math.max(lo, target));
      if (Math.abs(goal - shown) > STEP * 1.2) shown = goal - Math.sign(goal - shown) * STEP;
      const gap = goal - shown;
      const move = Math.sign(gap) * Math.min(Math.abs(gap) * (1 - Math.exp(-FOLLOW * dt)), MAX_SPEED * dt);
      shown = Math.abs(gap) < 0.0004 ? goal : shown + move;
      paint(shown);
      if (shown !== goal) anim = requestAnimationFrame(animate);
      else last = 0;
    };
    const onScroll = () => {
      target = measure();
      if (!anim) anim = requestAnimationFrame(animate);
    };
    const onResize = () => {
      unit = stage.offsetHeight || window.innerHeight;
      onScroll();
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
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(anim);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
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
          {/* 지금 부서의 활동 사진(데스크톱만, 장식). 사진이 없는 부서는 비워 둔다 */}
          <div className={styles.strips}>
            {teams.map((team, i) =>
              team.photos.length > 0 ? (
                <div key={team.name} className={styles.strip} data-strip={i}>
                  {team.photos.slice(0, 3).map((photo) => (
                    // eslint-disable-next-line @next/next/no-img-element -- /api/img 경로의 작은 장식 사진(크기 고정, 지연 로딩)
                    <img key={photo.id} src={`/api/img/${photo.id}?w=400`} alt={photo.title} loading="lazy" draggable={false} />
                  ))}
                </div>
              ) : null,
            )}
          </div>
        </div>
        <div className={styles.cards}>
          {teams.map((team, i) => (
            <article key={team.name} className={styles.card} data-card data-side={i % 2 === 0 ? "left" : "right"} aria-labelledby={`team-${team.tint}`}>
              <p className={styles.dept}>
                <span className={styles.deptName}>{team.name}</span>
                <span className={styles.deptEn}>{ENGLISH[team.tint]}</span>
                {team.link &&
                  (team.link.external ? (
                    <a className={styles.more} href={team.link.href} target="_blank" rel="noopener noreferrer">
                      {team.link.label}
                    </a>
                  ) : (
                    <Link className={styles.more} href={team.link.href}>
                      {team.link.label}
                    </Link>
                  ))}
              </p>
              {/* 제목 자리에 부서 설명 문단 전체(예전 한 줄 제목은 뺐다) */}
              <h3 id={`team-${team.tint}`} className={styles.title}>
                {team.story.role}
              </h3>
              <p className={styles.sub}>주요 활동</p>
              <p className={styles.list}>
                {team.story.highlights.map((item, k) => (
                  <span key={item}>
                    {k > 0 && <span aria-hidden> · </span>}
                    <span className={styles.item}>{item}</span>
                  </span>
                ))}
              </p>
              <hr className={styles.rule} />
              <p className={styles.sub}>부서 혜택</p>
              <p className={styles.perk}>{team.story.perk}</p>
            </article>
          ))}
        </div>
      </div>
      {/* 멈추는 자리: 도입 제목, 그리고 부서 카드마다 다 올라와 선 위치(같은 묶음 안에서는 한 장씩 넘어간다) */}
      {[0, ...teams.map((_, i) => INTRO + i * STEP + SETTLE)].map((d) => (
        <span key={d} className="snap-point" data-snap="teams" style={{ top: `${d * 100}svh` }} aria-hidden />
      ))}
    </div>
  );
}
