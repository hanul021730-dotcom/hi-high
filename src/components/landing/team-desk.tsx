"use client";
// SCR-P01 부서 소개 (FN-P01): 하이하이 컴퓨터. 화면 속 부서 폴더를 누르면 창이 폴더 → 화면 → 섹션 전체로 펼쳐지며 소개가 나온다.
// 창 안: 부서 이름 · 하는 일 · 했던 활동 라벨 · 혜택 티켓 · 테이프로 붙인 활동 사진(잡지 톤). 위 탭으로 부서를 바꾸고 닫기로 다시 폴더 속으로.
// 휴대폰은 창이 화면 전체로 열린다. 컴퓨터는 특정 제품을 본뜨지 않은 하이하이 전용 디자인.
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import styles from "./team-desk.module.css";

export type Team = {
  name: string;
  tint: "volunteer" | "culture" | "promo";
  description: string;
  count: number | null;
  photos: { id: string; title: string }[];
  story: { english: string; role: string; highlights: readonly string[]; perk: string };
  link: { href: string; label: string; external?: boolean } | null;
};

type Props = { teams: Team[]; about: string; applyUrl: string };
type Item = { label: string; tint: Team["tint"] | "join" };

const CLOSE_EASE = "cubic-bezier(0.6, 0, 0.35, 1)";
const two = (n: number) => String(n).padStart(2, "0");

function ActionLink({ link }: { link: NonNullable<Team["link"]> }) {
  return link.external ? (
    <a className={styles.action} href={link.href} target="_blank" rel="noopener noreferrer">
      {link.label}
    </a>
  ) : (
    <Link className={styles.action} href={link.href}>
      {link.label}
    </Link>
  );
}

/** 테이프로 붙인 사진 한 장. 원본 비율 그대로(카드뉴스 글자가 잘리지 않게). */
function Print({ id, alt, caption }: { id: string; alt: string; caption: string }) {
  return (
    <figure className={styles.print}>
      <span className={styles.tape} aria-hidden="true" />
      {/* 공개 활동 대표 사진(이미지 중계 API) */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/api/img/${id}?w=600`} alt={alt} draggable={false} />
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

function DeptArticle({ team, index }: { team: Team; index: number }) {
  const photos = team.photos.slice(0, 3);
  return (
    <div className={styles.article} data-tint={team.tint}>
      <div className={styles.collage} data-count={photos.length}>
        {photos.length ? (
          photos.map((photo, i) => <Print key={photo.id} id={photo.id} alt={photo.title} caption={`${two(i + 1)} ${photo.title}`} />)
        ) : (
          <p className={styles.emptyWord} aria-hidden="true">
            {team.name}
          </p>
        )}
      </div>
      <div className={styles.text}>
        <p className={styles.meta}>
          <span>Dept. {two(index + 1)}</span>
          <span>{team.count ? `활동 기록 ${team.count}건` : "HI-HIGH 부서 소개"}</span>
        </p>
        <h3 className={styles.display}>{team.name}</h3>
        <p className={styles.english}>{team.story.english}</p>
        <p className={styles.deck}>{team.description}</p>
        <p className={styles.body}>{team.story.role}</p>
        <ul className={styles.labels} aria-label={`${team.name}이 했던 활동`}>
          {team.story.highlights.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <div className={styles.ticket}>
          <span className={styles.ticketSide} aria-hidden="true">
            Perk
          </span>
          <p>{team.story.perk}</p>
        </div>
        {team.link && <ActionLink link={team.link} />}
      </div>
    </div>
  );
}

function JoinArticle({ about, applyUrl }: { about: string; applyUrl: string }) {
  return (
    <div className={styles.article} data-tint="join">
      <div className={styles.joinArt}>
        <Image src="/images/high-five-hands.png" alt="" width={520} height={293} />
      </div>
      <div className={styles.text}>
        <p className={styles.meta}>
          <span>Join us</span>
          <span>HI-HIGH</span>
        </p>
        <h3 className={styles.display}>함께할래요?</h3>
        <p className={styles.english}>Next page is yours</p>
        <p className={styles.body}>{about}</p>
        <div className={styles.ticket}>
          <span className={styles.ticketSide} aria-hidden="true">
            Admit one
          </span>
          <p>활동 신청은 HI-HIGH 신청 사이트에서 받아요. 처음이어도 괜찮아요.</p>
        </div>
        <ActionLink link={{ href: applyUrl, label: "활동 신청하기", external: true }} />
      </div>
    </div>
  );
}

export function TeamDesk({ teams, about, applyUrl }: Props) {
  const items: Item[] = [...teams.map((t) => ({ label: t.name, tint: t.tint })), { label: "함께하기", tint: "join" as const }];

  const wrap = useRef<HTMLDivElement>(null);
  const computer = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const icons = useRef<(HTMLButtonElement | null)[]>([]);

  const [open, setOpen] = useState<number | null>(null);
  const opening = useRef(false); // 다음 렌더에서 펼치기 애니메이션
  const switching = useRef(false); // 다음 렌더에서 탭 전환 애니메이션
  const closing = useRef(false);
  const reduced = useRef(false);

  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  // 폴더 → 화면 → 최종 창 위치로 가는 transform 키프레임 (FLIP)
  const frames = useCallback((i: number): Keyframe[] => {
    const p = panel.current!.getBoundingClientRect();
    const icon = icons.current[i]?.getBoundingClientRect() ?? p;
    const sc = screen.current?.getBoundingClientRect() ?? p;
    const to = (r: DOMRect) => `translate(${r.left - p.left}px, ${r.top - p.top}px) scale(${r.width / p.width}, ${r.height / p.height})`;
    // 구간마다 따로 감속: 폴더에서 화면까지 한 번, 화면에서 섹션까지 한 번 "촤라락"
    return [
      { transform: to(icon), offset: 0, easing: "cubic-bezier(0.3, 0.6, 0.25, 1)" },
      { transform: to(sc), offset: 0.38, easing: "cubic-bezier(0.55, 0, 0.15, 1)" },
      { transform: "none", offset: 1 },
    ];
  }, []);

  const openAt = (i: number) => {
    if (closing.current) return;
    opening.current = true;
    setOpen(i);
  };

  const switchTo = (i: number) => {
    if (i === open || closing.current) return;
    switching.current = true;
    setOpen(i);
  };

  const close = useCallback(() => {
    const p = panel.current;
    if (open === null || !p || closing.current) return;
    closing.current = true;
    const i = open;
    const fast = reduced.current;
    content.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: fast ? 0 : 160, fill: "forwards" });
    const back = frames(i)
      .slice()
      .reverse()
      .map((f) => ({ ...f, offset: 1 - (f.offset as number) }));
    const anim = p.animate(back, { duration: fast ? 0 : 640, delay: fast ? 0 : 90, easing: CLOSE_EASE, fill: "forwards" });
    anim.onfinish = () => {
      closing.current = false;
      setOpen(null);
      icons.current[i]?.focus({ preventScroll: true });
    };
  }, [frames, open]);

  // 펼치기 · 탭 전환 애니메이션
  useLayoutEffect(() => {
    if (open === null) return;
    const fast = reduced.current;
    if (opening.current && panel.current) {
      opening.current = false;
      panel.current.animate(frames(open), { duration: fast ? 0 : 1050, easing: "linear" });
      content.current?.animate(
        [
          { opacity: 0, transform: "translateY(18px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: fast ? 0 : 420, delay: fast ? 0 : 760, easing: "ease-out", fill: "backwards" },
      );
      closeBtn.current?.focus({ preventScroll: true });
    } else if (switching.current) {
      switching.current = false;
      content.current?.animate(
        [
          { opacity: 0, transform: "translateX(14px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: fast ? 0 : 320, easing: "ease-out" },
      );
    }
  }, [open, frames]);

  // Esc로 닫기, 휴대폰(전체 화면 창)에서는 뒤 페이지 스크롤 잠금
  useEffect(() => {
    if (open === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    const root = document.documentElement;
    const lock = window.matchMedia("(max-width: 760px)").matches;
    const before = root.style.overflow;
    if (lock) root.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      if (lock) root.style.overflow = before;
    };
  }, [open, close]);

  // 마우스를 따라 컴퓨터가 살짝 기운다(터치 · 모션 줄이기는 끔)
  const onPointerMove = (event: React.PointerEvent) => {
    if (event.pointerType !== "mouse" || reduced.current || !computer.current || open !== null) return;
    const r = computer.current.getBoundingClientRect();
    const x = (event.clientX - r.left) / r.width - 0.5;
    const y = (event.clientY - r.top) / r.height - 0.5;
    computer.current.style.setProperty("--ry", `${(x * 6).toFixed(2)}deg`);
    computer.current.style.setProperty("--rx", `${(-y * 4).toFixed(2)}deg`);
  };
  const onPointerLeave = () => {
    computer.current?.style.setProperty("--ry", "0deg");
    computer.current?.style.setProperty("--rx", "0deg");
  };

  const current = open === null ? null : items[open];

  return (
    <div ref={wrap} className={styles.wrap} data-team-desk="" data-open={open !== null || undefined}>
      <div className={styles.stage} onPointerMove={onPointerMove} onPointerLeave={onPointerLeave}>
        <div ref={computer} className={styles.computer} inert={open !== null} style={{ "--rx": "0deg", "--ry": "0deg" } as CSSProperties}>
          <div className={styles.case}>
            <div className={styles.bezel}>
              <div ref={screen} className={styles.screen}>
                <div className={styles.menubar}>
                  <span className={styles.menuLogo}>
                    <Image src="/images/hihigh-original-hand.png" alt="" width={28} height={26} />
                    HI-HIGH
                  </span>
                  <span>부서 소개 · Vol. 01</span>
                </div>
                <div className={styles.desktop}>
                  <Image className={styles.wallArt} src="/images/high-five-hands.png" alt="" width={420} height={236} />
                  <p className={styles.note}>폴더를 눌러 열어 보세요</p>
                  <ul className={styles.icons}>
                    {items.map((item, i) => (
                      <li key={item.label}>
                        <button
                          ref={(el) => {
                            icons.current[i] = el;
                          }}
                          type="button"
                          className={styles.icon}
                          data-kind={item.tint === "join" ? "file" : "folder"}
                          data-tint={item.tint}
                          aria-haspopup="dialog"
                          onClick={() => openAt(i)}
                        >
                          <span className={styles.glyph} aria-hidden="true" />
                          <span className={styles.iconLabel}>{item.label}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
            <div className={styles.chin}>
              <span className={styles.grille} aria-hidden="true" />
              <span className={styles.badge}>
                <Image src="/images/hihigh-original-hand.png" alt="" width={22} height={21} />
                HI-HIGH
              </span>
              <span className={styles.led} aria-hidden="true" />
            </div>
          </div>
          <div className={styles.neck} aria-hidden="true" />
          <div className={styles.foot} aria-hidden="true" />
        </div>
      </div>

      {open !== null && current && (
        <div ref={panel} className={styles.panel} role="dialog" aria-label={`${current.label} 소개`} data-tint={current.tint}>
          <div className={styles.titlebar}>
            <nav className={styles.tabs} aria-label="부서 바꾸기">
              {items.map((item, i) => (
                <button key={item.label} type="button" aria-current={i === open || undefined} onClick={() => switchTo(i)}>
                  {item.label}
                </button>
              ))}
            </nav>
            <button ref={closeBtn} type="button" className={styles.close} onClick={close}>
              닫기
            </button>
          </div>
          <div ref={content} className={styles.content}>
            {open < teams.length ? <DeptArticle team={teams[open]!} index={open} /> : <JoinArticle about={about} applyUrl={applyUrl} />}
          </div>
        </div>
      )}
    </div>
  );
}
