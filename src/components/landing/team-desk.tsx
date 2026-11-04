"use client";
// SCR-P01 부서 소개 (FN-P01): 하이하이 컴퓨터. 화면 속에 유리 방울 아이콘(봉사부 편지 · 문화부 운동화 · 홍보부 카메라 · 함께하기 손)이 몽글몽글 떠다니고,
// 누르면 창이 방울 → 화면 → 섹션 전체로 펼쳐지며 소개가 나온다. 마우스를 가까이 대면 방울이 살짝 비켜난다.
// 창은 맥 메일 창처럼 부드럽게: 제목줄(닫기 점) · 부서 줄 · 제목 줄 · 본문(하는 일 · 했던 활동 · 혜택) · 첨부 사진 · 아래 버튼 줄. 닫으면 다시 방울 속으로.
// 휴대폰은 창이 화면 전체로 열린다. 컴퓨터는 특정 제품을 본뜨지 않은 하이하이 전용 디자인.
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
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

/** 방울 속 아이콘: 직접 그린 그림(특정 서비스 로고를 본뜨지 않음) */
function BubbleIcon({ tint }: { tint: Item["tint"] }) {
  const gid = useId().replace(/:/g, "");
  if (tint === "volunteer")
    return (
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <rect className={styles.svgPaper} x="9" y="18" width="46" height="31" rx="5" />
        <path className={styles.svgShade} d="M9 23c0-2.8 2.2-5 5-5h36c2.8 0 5 2.2 5 5L32 38 9 23z" />
        <path className={styles.svgLine} d="M11 47l15-12M53 47 38 35" />
        <circle className={styles.svgSeal} cx="32" cy="37" r="7.5" />
        <path className={styles.svgPaperFill} d="M32 41.2c-3.4-2.3-5-4-5-5.8a2.5 2.5 0 0 1 5-.6 2.5 2.5 0 0 1 5 .6c0 1.8-1.6 3.5-5 5.8z" />
      </svg>
    );
  if (tint === "culture")
    return (
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path className={styles.svgMotion} d="M3 29h8M1 35h9M4 41h6" />
        <path className={styles.svgShoe} d="M14 42c0-7 3-12 8-14l7-2c2 4 6 6 11 6 8 0 14 3 17 9v4H14z" />
        <path className={styles.svgLine} d="M28 30l-3 4M33 31l-2 4M38 32l-1 4" />
        <path className={styles.svgPaperStroke} d="M20 38c8 2 18 2 30-1" />
        <rect className={styles.svgSole} x="12" y="44" width="47" height="7" rx="3.5" />
      </svg>
    );
  if (tint === "promo")
    return (
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient id={gid} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" style={{ stopColor: "var(--dept-culture)" }} />
            <stop offset="0.55" style={{ stopColor: "var(--dept-promo)" }} />
            <stop offset="1" style={{ stopColor: "var(--lavender)" }} />
          </linearGradient>
        </defs>
        <rect x="22" y="12" width="14" height="7" rx="2.5" fill={`url(#${gid})`} />
        <rect x="10" y="17" width="44" height="36" rx="12" fill={`url(#${gid})`} />
        <circle className={styles.svgLens} cx="32" cy="36" r="10" />
        <circle className={styles.svgPaperFill} cx="32" cy="36" r="3.5" opacity="0.7" />
        <circle className={styles.svgPaperFill} cx="45" cy="25" r="2.6" />
      </svg>
    );
  return <Image className={styles.bubbleLogo} src="/images/hihigh-original-hand.png" alt="" width={64} height={60} />;
}

const FLOAT = [
  { x: 22, y: 42, dur: 7.2, delay: -1.2 },
  { x: 44, y: 66, dur: 8.6, delay: -3.4 },
  { x: 63, y: 36, dur: 6.6, delay: -2.1 },
  { x: 82, y: 62, dur: 9.4, delay: -5.0 },
];

function DeptArticle({ team }: { team: Team }) {
  const photos = team.photos.slice(0, 4);
  return (
    <div className={styles.article} data-tint={team.tint}>
      <div className={styles.field}>
        <span className={styles.fieldLabel}>제목</span>
        <p className={styles.subject}>{team.description}</p>
      </div>
      <div className={styles.mail}>
        <div className={styles.letter}>
          <p className={styles.kicker}>
            {team.story.english}
            {team.count ? ` · 활동 기록 ${team.count}건` : ""}
          </p>
          <h3 className={styles.heading}>{team.name}</h3>
          <p className={styles.body}>{team.story.role}</p>
          <p className={styles.smallLabel}>이런 걸 했어요</p>
          <ul className={styles.tags}>
            {team.story.highlights.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <div className={styles.perk}>
            <span>혜택</span>
            <p>{team.story.perk}</p>
          </div>
        </div>
        <div className={styles.attachments}>
          <p className={styles.smallLabel}>첨부 사진 {photos.length}</p>
          {photos.length ? (
            <ul className={styles.tiles} data-count={photos.length}>
              {photos.map((photo) => (
                <li key={photo.id}>
                  <figure>
                    {/* 공개 활동 대표 사진(이미지 중계 API), 원본 비율 그대로 */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/img/${photo.id}?w=600`} alt={photo.title} draggable={false} />
                    <figcaption>{photo.title}</figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.noTiles}>사진을 모으고 있어요</p>
          )}
        </div>
      </div>
    </div>
  );
}

function JoinArticle({ about }: { about: string }) {
  return (
    <div className={styles.article} data-tint="join">
      <div className={styles.field}>
        <span className={styles.fieldLabel}>제목</span>
        <p className={styles.subject}>다음 페이지는 당신과 함께</p>
      </div>
      <div className={styles.mail}>
        <div className={styles.letter}>
          <p className={styles.kicker}>Join us</p>
          <h3 className={styles.heading}>함께할래요?</h3>
          <p className={styles.body}>{about}</p>
          <div className={styles.perk}>
            <span>신청</span>
            <p>활동 신청은 HI-HIGH 신청 사이트에서 받아요. 처음이어도 괜찮아요.</p>
          </div>
        </div>
        <div className={styles.attachments}>
          <div className={styles.joinArt}>
            <Image src="/images/high-five-hands.png" alt="" width={520} height={293} />
          </div>
        </div>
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
  const bubbles = useRef<(HTMLSpanElement | null)[]>([]);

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
    const icon = bubbles.current[i]?.getBoundingClientRect() ?? p;
    const sc = screen.current?.getBoundingClientRect() ?? p;
    const to = (r: DOMRect) => `translate(${r.left - p.left}px, ${r.top - p.top}px) scale(${r.width / p.width}, ${r.height / p.height})`;
    // 구간마다 따로 감속: 폴더에서 화면까지 한 번, 화면에서 섹션까지 한 번 "촤라락"
    return [
      { transform: to(icon), borderRadius: "50%", offset: 0, easing: "cubic-bezier(0.3, 0.6, 0.25, 1)" },
      { transform: to(sc), borderRadius: "12px", offset: 0.38, easing: "cubic-bezier(0.55, 0, 0.15, 1)" },
      { transform: "none", borderRadius: "20px", offset: 1 },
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

  // 마우스를 따라 컴퓨터가 살짝 기울고, 가까운 방울은 살짝 비켜난다(터치 · 모션 줄이기는 끔)
  const onPointerMove = (event: React.PointerEvent) => {
    if (event.pointerType !== "mouse" || reduced.current || !computer.current || open !== null) return;
    const r = computer.current.getBoundingClientRect();
    const x = (event.clientX - r.left) / r.width - 0.5;
    const y = (event.clientY - r.top) / r.height - 0.5;
    computer.current.style.setProperty("--ry", `${(x * 6).toFixed(2)}deg`);
    computer.current.style.setProperty("--rx", `${(-y * 4).toFixed(2)}deg`);
    for (const btn of icons.current) {
      if (!btn) continue;
      const b = btn.getBoundingClientRect();
      const dx = b.left + b.width / 2 - event.clientX;
      const dy = b.top + b.height / 2 - event.clientY;
      const d = Math.hypot(dx, dy) || 1;
      const reach = 150;
      const push = d < reach ? ((reach - d) / reach) * 16 : 0;
      btn.style.setProperty("--px", `${((dx / d) * push).toFixed(1)}px`);
      btn.style.setProperty("--py", `${((dy / d) * push).toFixed(1)}px`);
    }
  };
  const onPointerLeave = () => {
    computer.current?.style.setProperty("--ry", "0deg");
    computer.current?.style.setProperty("--rx", "0deg");
    for (const btn of icons.current) {
      btn?.style.setProperty("--px", "0px");
      btn?.style.setProperty("--py", "0px");
    }
  };

  const current = open === null ? null : items[open];

  return (
    <div ref={wrap} className={styles.wrap} data-team-desk="" data-open={open !== null || undefined}>
      <span className={styles.orb} data-n="1" aria-hidden="true" />
      <span className={styles.orb} data-n="2" aria-hidden="true" />
      <span className={styles.orb} data-n="3" aria-hidden="true" />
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
                  <span>방울을 눌러 보세요</span>
                </div>
                <div className={styles.desktop}>
                  <ul className={styles.icons}>
                    {items.map((item, i) => {
                      const f = FLOAT[i % FLOAT.length]!;
                      return (
                        <li key={item.label} style={{ left: `${f.x}%`, top: `${f.y}%` }}>
                          <button
                            ref={(el) => {
                              icons.current[i] = el;
                            }}
                            type="button"
                            className={styles.icon}
                            data-tint={item.tint}
                            aria-haspopup="dialog"
                            onClick={() => openAt(i)}
                          >
                            <span className={styles.float} style={{ "--dur": `${f.dur}s`, "--delay": `${f.delay}s` } as CSSProperties}>
                              <span
                                ref={(el) => {
                                  bubbles.current[i] = el;
                                }}
                                className={styles.bubble}
                              >
                                <BubbleIcon tint={item.tint} />
                              </span>
                              <span className={styles.iconLabel}>{item.label}</span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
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
            <p className={styles.windowTitle}>{current.tint === "join" ? "함께하기" : `${current.label} 소개`}</p>
            <div className={styles.lights}>
              <button ref={closeBtn} type="button" className={styles.lightClose} onClick={close} aria-label="창 닫기" />
              <span className={styles.lightMin} aria-hidden="true" />
              <span className={styles.lightMax} aria-hidden="true" />
            </div>
          </div>
          <div className={styles.field}>
            <span className={styles.fieldLabel}>부서</span>
            <nav className={styles.tabs} aria-label="부서 바꾸기">
              {items.map((item, i) => (
                <button key={item.label} type="button" aria-current={i === open || undefined} onClick={() => switchTo(i)}>
                  {item.label}
                </button>
              ))}
            </nav>
          </div>
          <div ref={content} className={styles.content}>
            {open < teams.length ? <DeptArticle team={teams[open]!} /> : <JoinArticle about={about} />}
          </div>
          <div className={styles.footer}>
            {open < teams.length ? (
              teams[open]!.link && <ActionLink link={teams[open]!.link!} />
            ) : (
              <ActionLink link={{ href: applyUrl, label: "활동 신청하기", external: true }} />
            )}
            <button type="button" className={styles.footClose} onClick={close}>
              닫기
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
