"use client";
// SCR-P01 부서 소개 (레퍼런스: contentarchitecture.dev 기능 소개 구간).
// 부서마다 ① 글자 띠가 밝은 바탕에서 어두운 바탕으로 번지고(GlyphWipe in) ② 왼쪽 설명(소개 · 하는 일 · 활동 · 혜택)만 스크롤되고
// 오른쪽은 화면에 붙은 채 활동 사진이 방울 속에서 둥둥 떠다닌다 ③ 다시 글자 띠가 밝은 바탕으로 걷히고 다음 부서로 넘어간다.
// 글자 띠는 캔버스로 그리고(장식, 스크린리더 제외), 스크롤 위치에 따라 경계가 움직이며 일부 글자가 바뀐다. 모션 줄이기면 멈춘 그림.
import Link from "next/link";
import { useEffect, useRef } from "react";
import type { Team } from "@/components/landing/team-desk";
import styles from "./team-chapters.module.css";

const LABEL: Record<Team["tint"], string> = { volunteer: "VOLUNTEER", culture: "CULTURE", promo: "PROMOTION" };

/** 0~1 사이 고정 난수(칸 위치마다 늘 같은 값) */
function noise(a: number, b: number, salt: number) {
  const x = Math.sin(a * 127.1 + b * 311.7 + salt * 74.7) * 43758.5453;
  return x - Math.floor(x);
}

function GlyphWipe({ words, dir }: { words: string; dir: "in" | "out" }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const text = words.toUpperCase();
    let cols = 0;
    let rows = 0;
    let cw = 0;
    let ch = 0;
    let tick = 0;
    let frame = 0;
    let timer = 0;
    let visible = false;
    let dark = "";
    let light = "";

    const size = () => {
      const cs = getComputedStyle(canvas);
      dark = cs.color;
      light = cs.outlineColor;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cw = w < 700 ? 10 : 13;
      ch = w < 700 ? 16 : 20;
      cols = Math.ceil(w / cw);
      rows = Math.ceil(h / ch);
      ctx.font = `600 ${w < 700 ? 10 : 12}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
    };

    const draw = () => {
      frame = 0;
      const r = canvas.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
      // 스크롤할수록 들어올 때는 어두운 쪽이, 나갈 때는 밝은 쪽이 넓어진다
      const shift = reduce ? 0 : (dir === "in" ? p - 0.5 : 0.5 - p) * 0.5;
      ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      for (let y = 0; y < rows; y++) {
        const t = (y + 0.5) / rows;
        const d = Math.min(1.2, Math.max(-0.2, (dir === "in" ? t : 1 - t) + shift));
        const edge = Math.pow(Math.max(0, d), 1.6);
        for (let x = 0; x < cols; x++) {
          const v = noise(x, y, 1);
          const flip = noise(x, y, 2);
          const live = flip < 0.07 ? tick : 0;
          const glyph = text[(y * 7 + x + live * 3) % text.length] ?? " ";
          const cx = x * cw + cw / 2;
          const cy = y * ch + ch / 2;
          if (v < edge - 0.03) {
            ctx.fillStyle = dark;
            ctx.fillRect(x * cw, y * ch, cw + 0.5, ch + 0.5);
            ctx.globalAlpha = 0.14;
            ctx.fillStyle = light;
            ctx.fillText(glyph, cx, cy);
            ctx.globalAlpha = 1;
          } else if (v < edge + 0.07) {
            if (flip < 0.55) {
              ctx.fillStyle = dark;
              ctx.fillRect(x * cw, y * ch, cw + 0.5, ch + 0.5);
              ctx.fillStyle = light;
            } else ctx.fillStyle = dark;
            ctx.fillText(glyph, cx, cy);
          } else if (v < d + 0.16 && flip > 0.45) {
            ctx.globalAlpha = 0.5;
            ctx.fillStyle = dark;
            ctx.fillText(glyph, cx, cy);
            ctx.globalAlpha = 1;
          }
        }
      }
    };
    const request = () => {
      if (!frame && visible) frame = requestAnimationFrame(draw);
    };

    size();
    draw();
    const io = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      window.clearInterval(timer);
      if (visible && !reduce) {
        timer = window.setInterval(() => {
          tick++;
          request();
        }, 110);
        request();
      }
    });
    io.observe(canvas);
    const onResize = () => {
      size();
      draw();
    };
    if (!reduce) window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      io.disconnect();
      window.clearInterval(timer);
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", onResize);
    };
  }, [words, dir]);

  return <canvas ref={ref} className={styles.wipe} data-dir={dir} aria-hidden />;
}

// 방울 자리(오른쪽 화면 기준 %): 크기 · 위치 · 떠다니는 속도가 조금씩 다르다
const SPOTS = [
  { x: 14, y: 14, s: 42, dur: 9, delay: 0 },
  { x: 58, y: 8, s: 30, dur: 11, delay: -3 },
  { x: 52, y: 44, s: 40, dur: 10, delay: -6 },
  { x: 8, y: 58, s: 30, dur: 12, delay: -2 },
  { x: 40, y: 74, s: 22, dur: 8, delay: -5 },
  { x: 76, y: 70, s: 18, dur: 13, delay: -8 },
];

function Bubbles({ team }: { team: Team }) {
  const words = [...team.story.highlights, team.story.english];
  return (
    <div className={styles.bubbles}>
      {SPOTS.map((spot, i) => {
        const photo = team.photos[i];
        const style = { "--x": `${spot.x}%`, "--y": `${spot.y}%`, "--s": spot.s, "--dur": `${spot.dur}s`, "--delay": `${spot.delay}s` } as React.CSSProperties;
        return (
          <span key={i} className={styles.bubble} style={style} data-photo={photo ? "" : undefined}>
            {photo ? (
              // 공개 활동 대표 사진(이미지 중계 API)
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/img/${photo.id}?w=600`} alt={photo.title} loading="lazy" />
            ) : (
              <b aria-hidden>{words[(i - team.photos.length) % words.length]}</b>
            )}
          </span>
        );
      })}
    </div>
  );
}

function Chapter({ team, index }: { team: Team; index: number }) {
  // 글자 띠는 고정폭 칸에 맞게 영문만 쓴다
  const words = `${team.story.english} · ${LABEL[team.tint]} · HI-HIGH · SINCE 2021 · ${LABEL[team.tint]} TEAM · `;
  return (
    <article className={styles.chapter} data-tint={team.tint} aria-labelledby={`team-${team.tint}`}>
      <GlyphWipe words={words} dir="in" />
      <div className={styles.body} data-tone="night">
        <div className={styles.text}>
          <header className={styles.intro}>
            <p className={styles.index}>
              0{index + 1} / {LABEL[team.tint]}
            </p>
            <h3 id={`team-${team.tint}`} className={styles.name}>
              {team.name}
            </h3>
            <p className={styles.lead}>{team.description}</p>
            {team.count != null && team.count > 0 && <p className={styles.count}>지금까지 활동 {team.count}개</p>}
          </header>
          <section className={styles.block}>
            <p className={styles.kicker}>001 / 하는 일</p>
            <p>{team.story.role}</p>
          </section>
          <section className={styles.block}>
            <p className={styles.kicker}>002 / 이런 활동을 해요</p>
            <ul className={styles.list}>
              {team.story.highlights.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
          <section className={styles.block}>
            <p className={styles.kicker}>003 / 부원 혜택</p>
            <p>{team.story.perk}</p>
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
          </section>
        </div>
        <div className={styles.stage}>
          <Bubbles team={team} />
        </div>
      </div>
      <GlyphWipe words={words} dir="out" />
    </article>
  );
}

export function TeamChapters({ teams }: { teams: Team[] }) {
  return (
    <div className={styles.chapters}>
      {teams.map((team, i) => (
        <Chapter key={team.name} team={team} index={i} />
      ))}
    </div>
  );
}
