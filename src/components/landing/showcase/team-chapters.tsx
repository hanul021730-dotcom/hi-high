// SCR-P01 부서 소개 (레퍼런스: contentarchitecture.dev 기능 소개 구간의 "왼쪽은 스크롤, 오른쪽은 고정" 형식).
// 부서마다 한 장: 바탕색이 부서 색으로 부드럽게 바뀌고(data-tone), 왼쪽 설명만 스크롤되며 오른쪽은 화면에 붙은 채
// 활동 사진이 원래 비율 그대로(잘리지 않게) 살짝 기울어진 채 둥둥 떠다닌다. 사진이 모자라면 활동 이름 조각으로 채운다.
import Link from "next/link";
import type { Team } from "@/components/landing/team-desk";
import styles from "./team-chapters.module.css";

const TONE: Record<Team["tint"], string> = { volunteer: "leaf", culture: "sage", promo: "mist" };
const LABEL: Record<Team["tint"], string> = { volunteer: "VOLUNTEER", culture: "CULTURE", promo: "PROMOTION" };

// 사진 자리(오른쪽 화면 기준 %): 너비 · 위치 · 기울기 · 떠다니는 속도가 조금씩 다르다. 높이는 사진 비율대로.
const SPOTS = [
  { x: 4, y: 8, w: 48, r: -4, dur: 9, delay: 0 },
  { x: 58, y: 2, w: 40, r: 3, dur: 11, delay: -3 },
  { x: 52, y: 50, w: 44, r: -2, dur: 10, delay: -6 },
  { x: 2, y: 56, w: 42, r: 4, dur: 12, delay: -2 },
]

function Floaters({ team }: { team: Team }) {
  const photos = team.photos.slice(0, SPOTS.length);
  const words = [...team.story.highlights];
  return (
    <div className={styles.floaters}>
      {SPOTS.map((spot, i) => {
        const photo = photos[i];
        const word = photo ? null : words[(i - photos.length) % words.length];
        if (!photo && !word) return null;
        const style = { "--x": `${spot.x}%`, "--y": `${spot.y}%`, "--w": `${spot.w}%`, "--r": `${spot.r}deg`, "--dur": `${spot.dur}s`, "--delay": `${spot.delay}s` } as React.CSSProperties;
        return photo ? (
          <figure key={i} className={styles.photo} style={style}>
            {/* 공개 활동 대표 사진(이미지 중계 API). 원래 비율 그대로 보여 준다 */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/img/${photo.id}?w=700`} alt={photo.title} loading="lazy" />
          </figure>
        ) : (
          <span key={i} className={styles.chip} style={style} aria-hidden>
            {word}
          </span>
        );
      })}
    </div>
  );
}

function Chapter({ team, index }: { team: Team; index: number }) {
  return (
    <article className={styles.chapter} data-tint={team.tint} data-tone={TONE[team.tint]} aria-labelledby={`team-${team.tint}`}>
      <div className={styles.body}>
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
          <Floaters team={team} />
        </div>
      </div>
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
