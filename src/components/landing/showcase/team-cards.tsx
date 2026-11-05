"use client";
// SCR-P01 부서 소개: 같은 크기의 박스 세 개가 가로로 나란히(모바일은 세로). 스크롤하면 오른쪽에서 왼쪽으로 밀려 들어온다(data-slide).
// 부서명 · 설명은 항상 보이고, 마우스를 올리면(터치는 탭) 위쪽 작은 그래픽만 움직인다. 마우스를 떼면 원래대로 돌아온다.
//   봉사부: 새싹이 부드럽게 자람 · 문화부: 겹친 티켓 두 장이 펼쳐짐 · 홍보부: 흩어진 사진과 글이 정렬되며 카드뉴스가 됨
// 세 효과는 같은 시간(0.7초) · 같은 곡선. "자세히 보기"를 누르면 상세 창(역할 · 혜택 · 사진 · 링크)이 열린다.
import Link from "next/link";
import { useRef, useState } from "react";
import type { Team } from "@/components/landing/team-desk";
import styles from "./showcase.module.css";

function Sprout() {
  return (
    <svg viewBox="0 0 160 110" className={`${styles.art} ${styles.sprout}`} aria-hidden>
      <ellipse className={styles.soil} cx="80" cy="96" rx="52" ry="9" />
      <ellipse className={styles.seed} cx="80" cy="88" rx="9" ry="6" />
      <path className={styles.stem} d="M80 90 C80 72 79 58 81 40" pathLength={1} />
      <path className={`${styles.leaf} ${styles.leafL}`} d="M80 56 C64 54 52 44 50 30 C66 30 78 40 80 56Z" />
      <path className={`${styles.leaf} ${styles.leafR}`} d="M81 46 C94 42 104 30 106 16 C90 18 82 30 81 46Z" />
    </svg>
  );
}

function Tickets() {
  return (
    <svg viewBox="0 0 160 110" className={`${styles.art} ${styles.tickets}`} aria-hidden>
      <g className={`${styles.ticket} ${styles.ticketBack}`}>
        <path d="M40 30h80a6 6 0 0 1 6 6v10a8 8 0 0 0 0 16v10a6 6 0 0 1-6 6H40a6 6 0 0 1-6-6V62a8 8 0 0 0 0-16V36a6 6 0 0 1 6-6Z" />
        <line x1="98" y1="36" x2="98" y2="72" />
      </g>
      <g className={`${styles.ticket} ${styles.ticketFront}`}>
        <path d="M40 34h80a6 6 0 0 1 6 6v10a8 8 0 0 0 0 16v10a6 6 0 0 1-6 6H40a6 6 0 0 1-6-6V66a8 8 0 0 0 0-16V40a6 6 0 0 1 6-6Z" />
        <line x1="98" y1="40" x2="98" y2="76" />
        <rect x="46" y="48" width="38" height="6" rx="3" />
        <rect x="46" y="60" width="26" height="6" rx="3" />
      </g>
    </svg>
  );
}

function CardNews() {
  return (
    <svg viewBox="0 0 160 110" className={`${styles.art} ${styles.news}`} aria-hidden>
      <rect className={styles.newsFrame} x="44" y="8" width="72" height="94" rx="8" />
      <rect className={`${styles.newsPhoto} ${styles.newsBit}`} x="52" y="16" width="56" height="40" rx="4" />
      <rect className={`${styles.newsLine} ${styles.newsBit}`} x="52" y="64" width="50" height="7" rx="3.5" />
      <rect className={`${styles.newsLine} ${styles.newsBit}`} x="52" y="76" width="36" height="7" rx="3.5" />
      <rect className={`${styles.newsDot} ${styles.newsBit}`} x="52" y="88" width="16" height="6" rx="3" />
    </svg>
  );
}

const ART: Record<Team["tint"], () => React.ReactElement> = { volunteer: Sprout, culture: Tickets, promo: CardNews };

export function TeamCards({ teams }: { teams: Team[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<Team | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const show = (team: Team) => {
    setOpen(team);
    dialog.current?.showModal();
  };

  return (
    <>
      <ul className={styles.cards}>
        {teams.map((team, i) => {
          const Art = ART[team.tint];
          return (
            <li key={team.name} data-slide={i} style={{ "--k": i } as React.CSSProperties}>
              <article
                className={styles.card}
                data-tint={team.tint}
                data-active={active === team.name ? "" : undefined}
                onPointerUp={(event) => {
                  // 터치: 탭하면 그래픽이 움직이고, 한 번 더 탭하면 돌아온다
                  if (event.pointerType !== "mouse" && !(event.target as HTMLElement).closest("button")) setActive((cur) => (cur === team.name ? null : team.name));
                }}
              >
                <div className={styles.artBox}>
                  <Art />
                </div>
                <div className={styles.cardText}>
                  <h3 className={styles.cardName}>{team.name}</h3>
                  <p className={styles.cardDesc}>{team.description}</p>
                  <button type="button" className={styles.cardMore} onClick={() => show(team)} aria-haspopup="dialog">
                    자세히 보기
                  </button>
                </div>
              </article>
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
