"use client";
// SCR-P01 부서 카드 (레퍼런스: BOAZ Our Tracks). 같은 크기의 세 카드. 마우스를 올리면 위쪽 태그 두 줄이 옆으로 흐르고,
// 누르면 상세 창(역할 · 혜택 · 사진 · 링크)이 열린다. 모바일(터치)에서는 태그가 천천히 계속 흐른다.
import Link from "next/link";
import { useRef, useState } from "react";
import type { Team } from "@/components/landing/team-desk";
import styles from "./showcase.module.css";

function Marquee({ items, reverse }: { items: readonly string[]; reverse?: boolean }) {
  // 한 바퀴가 카드 폭보다 길도록 반복하고, 두 벌을 이어 끊김 없이 흐르게 한다
  const base = Array.from({ length: Math.max(2, Math.ceil(6 / Math.max(1, items.length))) }, () => items).flat();
  return (
    <div className={styles.marquee} data-reverse={reverse ? "" : undefined} aria-hidden>
      <div className={styles.marqueeTrack}>
        {[...base, ...base].map((tag, i) => (
          <span key={i} data-accent={i % 3 === 1 ? "" : undefined}>
            {tag}
          </span>
        ))}
      </div>
    </div>
  );
}

export function TeamCards({ teams }: { teams: Team[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<Team | null>(null);
  const show = (team: Team) => {
    setOpen(team);
    dialog.current?.showModal();
  };

  return (
    <>
      <ul className={styles.cards}>
        {teams.map((team, i) => {
          const tags = team.story.highlights;
          return (
            <li key={team.name} data-up="" style={{ "--d": i } as React.CSSProperties}>
              <button type="button" className={styles.card} data-tint={team.tint} onClick={() => show(team)} aria-haspopup="dialog">
                <Marquee items={tags} />
                <Marquee items={[team.story.english, ...[...tags].reverse()]} reverse />
                <span className={styles.cardDesc}>{team.description}</span>
                <span className={styles.cardName}>{team.name}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby="team-dialog-title"
        onClose={() => setOpen(null)}
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current?.close();
        }}
      >
        {open && (
          <div className={styles.dialogBody}>
            <p className={styles.eyebrow}>{open.story.english}</p>
            <h3 id="team-dialog-title">{open.name}</h3>
            <p className={styles.dialogLead}>{open.description}</p>
            <p>{open.story.role}</p>
            <ul className={styles.dialogTags}>
              {open.story.highlights.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className={styles.perk}>
              <b>혜택</b> {open.story.perk}
            </p>
            {open.photos.length > 0 && (
              <div className={styles.photos}>
                {open.photos.slice(0, 3).map((photo) => (
                  // 공개 활동 대표 사진(이미지 중계 API), 원본 비율 그대로
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={photo.id} src={`/api/img/${photo.id}?w=600`} alt={photo.title} loading="lazy" />
                ))}
              </div>
            )}
            <div className={styles.dialogActions}>
              {open.link &&
                (open.link.external ? (
                  <a className={styles.pill} href={open.link.href} target="_blank" rel="noopener noreferrer">
                    {open.link.label}
                  </a>
                ) : (
                  <Link className={styles.pill} href={open.link.href}>
                    {open.link.label}
                  </Link>
                ))}
              <button type="button" className={styles.pillGhost} onClick={() => dialog.current?.close()}>
                닫기
              </button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
