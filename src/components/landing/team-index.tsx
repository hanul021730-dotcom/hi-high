"use client";
// SCR-P01 부서 소개 (FN-P01): 부서 이름을 크게 한 줄씩. 마우스를 올리거나 누른 부서가 펼쳐지며 설명 · 최근 활동 사진 · 기록 수.
// 터치 화면에서는 모두 펼친 상태로 보여 준다.
import Link from "next/link";
import { useState } from "react";
import styles from "./team-index.module.css";

export type Team = {
  name: string;
  tint: "volunteer" | "culture" | "promo";
  description: string;
  count: number | null;
  photos: { id: string; title: string }[];
  photoCaption: string;
  link: { href: string; label: string; external?: boolean } | null;
};

export function TeamIndex({ teams }: { teams: Team[] }) {
  const [active, setActive] = useState(0);

  return (
    <ul className={styles.index}>
      {teams.map((team, index) => {
        const open = index === active;
        return (
          <li key={team.name} className={styles.row} data-tint={team.tint} data-open={open || undefined} onMouseEnter={() => setActive(index)} onFocus={() => setActive(index)}>
            <button type="button" className={styles.head} aria-expanded={open} aria-controls={`team-${team.tint}`} onClick={() => setActive(index)}>
              <span className={styles.name}>{team.name}</span>
              <span className={styles.summary}>{team.description}</span>
            </button>
            <div className={styles.reveal} id={`team-${team.tint}`}>
              <div className={styles.revealInner}>
                <div className={styles.detail}>
                  {team.count !== null && team.count > 0 && (
                    <p className={styles.count}>
                      <strong>{team.count}</strong>건의 활동 기록
                    </p>
                  )}
                  {team.link &&
                    (team.link.external ? (
                      <a className={styles.link} href={team.link.href} target="_blank" rel="noopener noreferrer" tabIndex={open ? 0 : -1}>
                        {team.link.label}
                      </a>
                    ) : (
                      <Link className={styles.link} href={team.link.href} tabIndex={open ? 0 : -1}>
                        {team.link.label}
                      </Link>
                    ))}
                </div>
                {team.photos.length > 0 && (
                  <figure className={styles.strip}>
                    <div className={styles.photos}>
                      {team.photos.map((photo) => (
                        // 공개 활동 대표 사진(이미지 중계 API). 자르지 않고 원본 비율.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={photo.id} src={`/api/img/${photo.id}?w=400`} alt={photo.title} loading="lazy" />
                      ))}
                    </div>
                    <figcaption>{team.photoCaption}</figcaption>
                  </figure>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
