// SCR-P01 홈 쇼케이스 구간 (FN-P01, P02, P04). 레퍼런스: BOAZ(About · Our Tracks · 후기 띠), grail-app.com(마지막 화면), mandl.design(배경색 전환).
// data-fill: 스크롤과 함께 단어가 채워지는 문단(--p, 되돌아감), data-count: 화면에 들어오며 올라가는 숫자, data-up: 한 번 올라오는 요소,
// data-tone: 구간 배경색, data-chapter: 오른쪽 진행 바의 구간 이름. 움직임은 ShowcaseMotion이 붙인다.
import { CafeIcon, CameraIcon, MadeBy } from "@/components/site-footer";
import Image from "next/image";
import Link from "next/link";
import type { Team } from "@/components/landing/team-desk";
import { KAKAO_CHANNEL_COPY, STRENGTHS, WELCOME } from "@/lib/copy";
import type { RecruitStatus } from "@/lib/recruit-status";
import type { Review, ReviewDept } from "@/lib/schemas/review";
import { TermBars } from "./term-bars";
import styles from "./showcase.module.css";
import { MarqueeTrack } from "./marquee-track";
import { TeamChapters } from "./team-chapters";

const up = (d = 0) => ({ "data-up": "", style: { "--d": d } as React.CSSProperties });

/** About: 스크롤과 함께 채워지는 소개(D-01 선언문) → 기수 막대 지표(D-02, term-bars.tsx). */
export function ShowcaseAbout({
  intro,
  foundedYear,
  currentYear,
  term,
  members,
  total,
  termCounts,
}: {
  intro: string;
  foundedYear: number;
  currentYear: number;
  term: number;
  members: number;
  total: string;
  termCounts: number[];
}) {
  // D-01(2026-11-16): 작은따옴표로 감싼 영문('Hi' · 'High')은 따옴표를 빼고 이탤릭으로 강조한다. 나머지 글자는 그대로.
  const words = intro
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      const m = word.match(/^(.*?)['‘’]([A-Za-z][A-Za-z-]*)['‘’](.*)$/);
      return m ? { pre: m[1], em: m[2], post: m[3] } : { pre: word, em: "", post: "" };
    });
  return (
    <section id="about" className={styles.about} data-tone="paper" data-chapter="About" aria-labelledby="about-title">
      <div className={styles.aboutIntro}>
        {/* 손가락 · 휠 스크롤이 멈추는 자리: 소개 문장이 다 진해진 위치 */}
        <span className="snap-point" data-snap="" style={{ top: "20svh" }} aria-hidden />
        <p id="about-title" className={styles.eyebrow} {...up(0)}>
          About HI-HIGH
        </p>
        <p className={styles.fillText} data-fill style={{ "--n": words.length } as React.CSSProperties}>
          {words.map((word, i) => (
            <span key={i} style={{ "--i": i } as React.CSSProperties}>
              {word.pre}
              {word.em && <em className={styles.fillEm}>{word.em}</em>}
              {word.post}{" "}
            </span>
          ))}
        </p>
      </div>

      <TermBars foundedYear={foundedYear} currentYear={currentYear} termCounts={termCounts} total={total} members={members} term={term} />
      <ShowcaseWelcome />
      <ShowcaseStrengths />
    </section>
  );
}

/** 이런 분들을 환영해요(BL-77): About 구간 끝, 부서 소개 바로 앞. 왼쪽 이름표 + 오른쪽 제목 · 번호 목록(About 소개와 같은 틀). 문구는 copy.ts WELCOME. */
export function ShowcaseWelcome() {
  return (
    <section className={styles.welcome} aria-labelledby="welcome-title">
      {/* 멈추는 자리(2026-11-23): 없으면 휴대폰(한 장씩 넘기는 스냅)에서 기수 막대 → 부서 소개로 바로 넘어가 이 구간을 건너뛴다.
          묶음 "focus"(환영 · 차별점): 노트북 휠 한 번에 다음 구간으로 촥 넘어가 한 주제씩 본다 */}
      <span className="snap-point" data-snap="focus" style={{ top: 0 }} aria-hidden />
      <p className={styles.eyebrow} {...up(0)}>
        {WELCOME.eyebrow}
      </p>
      <div>
        <h2 id="welcome-title" className={styles.welcomeTitle} {...up(1)}>
          {WELCOME.title}
        </h2>
        <ol className={styles.welcomeList}>
          {WELCOME.items.map((item, i) => (
            <li key={item.title} {...up(2 + i)}>
              <span className={styles.welcomeNo} aria-hidden>
                {String(i + 1).padStart(2, "0")}
              </span>
              <div>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** 하이하이만의 차별점(BL-80): 환영 목록 다음, 부서 소개 바로 앞. 항목마다 제목 → 그림 → 설명 한두 줄(버튼 없음). 문구 · 그림은 copy.ts STRENGTHS. */
export function ShowcaseStrengths() {
  return (
    <section className={styles.strengths} aria-labelledby="strengths-title">
      {/* 멈추는 자리: 휴대폰 스냅 · 노트북 휠 자석이 이 구간을 건너뛰지 않게(구간이 한 화면, 내용은 가운데) */}
      <span className="snap-point" data-snap="focus" style={{ top: 0 }} aria-hidden />
      <p className={styles.eyebrow} {...up(0)}>
        {STRENGTHS.eyebrow}
      </p>
      <div>
        <h2 id="strengths-title" className={styles.welcomeTitle} {...up(1)}>
          {STRENGTHS.title}
        </h2>
        <ol className={styles.strengthList}>
          {STRENGTHS.items.map((item, i) => (
            <li key={item.title} {...up(2 + i)}>
              {/* 휴대폰에서 두 번째 항목에도 한 번 멈춘다(CSS 스냅만 — data-snap이 없어 노트북 휠 자석은 그대로) */}
              {i > 0 && <span className="snap-point" style={{ top: "-96px" }} aria-hidden />}
              <h3>
                <span className={styles.welcomeNo} aria-hidden>
                  {String(i + 1).padStart(2, "0")}
                </span>
                {item.title}
              </h3>
              <figure className={styles.strengthShot}>
                <Image src={item.image.src} width={item.image.width} height={item.image.height} alt={item.image.alt} sizes="(max-width: 760px) 92vw, 560px" />
              </figure>
              <p>{item.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function ShowcaseTeams({ teams }: { teams: Team[] }) {
  return (
    <section id="teams" className={styles.teams} data-tone="leaf" data-chapter="Teams" aria-labelledby="teams-title">
      <TeamChapters
        teams={teams}
        intro={
          <header className={styles.head}>
            <p className={styles.eyebrow}>Our Teams</p>
            <h2 id="teams-title" className={styles.headline}>
              부서 소개
            </h2>
          </header>
        }
      />
    </section>
  );
}

const ROWS: { dept: ReviewDept; word: string; dir: "right" | "left" }[] = [
  { dept: "봉사부", word: "VOLUNTEER", dir: "right" },
  { dept: "문화부", word: "CULTURE", dir: "left" },
  { dept: "홍보부", word: "PROMOTION", dir: "right" },
];

/** 후기 띠: 수평 띠 세 줄이 번갈아 반대로 흐른다. 부서마다 한 줄, 사이사이 큰 영문 부서명. 마우스를 올린 줄만 느려진다(MarqueeTrack). */
export function ShowcaseReviews({ reviews }: { reviews: Review[] }) {
  if (reviews.length === 0) return null;
  return (
    <section id="reviews" className={styles.reviews} data-tone="sage" data-chapter="Moments" data-snap="" aria-labelledby="reviews-title">
      <header className={styles.head}>
        <p className={styles.eyebrow} {...up(0)}>
          Moments
        </p>
        <h2 id="reviews-title" className={styles.headline} {...up(1)}>
          함께한 사람들의 이야기
        </h2>
      </header>
      <div className={styles.band}>
        {ROWS.map((row) => {
          const own = reviews.filter((r) => r.dept === row.dept);
          const list = own.length ? own : reviews;
          const loop = Array.from({ length: Math.max(1, Math.ceil(4 / list.length)) }, () => list).flat();
          const half = loop.flatMap((r, i) => [i % 2 === 0 ? { word: row.word, key: `w${i}` } : null, { review: r, key: `${r.id}-${i}` }]).filter(Boolean) as (
            | { word: string; key: string }
            | { review: Review; key: string }
          )[];
          return (
            <div key={row.dept} className={styles.bandRow} data-dir={row.dir}>
              <MarqueeTrack dir={row.dir} className={styles.bandTrack}>
                {[0, 1].map((copy) =>
                  half.map((item) =>
                    "word" in item ? (
                      <span key={`${copy}-${item.key}`} className={styles.bandWord} aria-hidden>
                        {item.word}
                      </span>
                    ) : (
                      <figure key={`${copy}-${item.key}`} className={styles.reviewCard} aria-hidden={copy === 1 ? true : undefined}>
                        <figcaption>
                          <b>{item.review.name}</b>
                          <span>
                            {item.review.term}기 {item.review.dept}
                          </span>
                        </figcaption>
                        <blockquote>{item.review.body}</blockquote>
                      </figure>
                    ),
                  ),
                )}
              </MarqueeTrack>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** 마지막 화면(grail-app.com 참고): 스크롤하면 진초록 판이 셔터처럼 아래에서 올라오고, 손 아이콘 · 다음 모집 소식 · 하단 정보가 나온다.
 *  2026-11-11: 이메일 알림 신청 대신 카카오톡 채널 친구 추가 버튼(누르면 채널로 이동만, 사이트에 신청 기록은 남지 않는다).
 *  모집 중이면 모집 페이지로, 채널 링크가 없으면 모집 상태 안내만. */
export function ShowcaseJoin({
  clubName,
  email,
  instagram,
  cafe,
  year,
  kakaoUrl,
  status,
  term,
  nextNotice,
}: {
  clubName: string;
  email: string;
  instagram: string;
  cafe: string;
  year: string;
  kakaoUrl: string;
  status: RecruitStatus;
  term: string;
  nextNotice: string;
}) {
  return (
    <section id="join" className={styles.join} data-tone="paper" data-chapter="Join" data-snap="" data-reveal-stage aria-labelledby="join-title">
      <div className={styles.joinStage}>
        <div className={styles.joinPanel}>
          <div className={styles.joinCurtain} aria-hidden />
          <div className={styles.joinInner}>
            <div className={styles.joinCenter}>
              <span className={styles.appIcon}>
                <Image src="/images/hihigh-original-hand.png" alt="" width={96} height={96} />
              </span>
              {status === "open" ? (
                <>
                  <h2 id="join-title">{term ? `지금 ${term}기 신입 부원을 모집하고 있어요` : "지금 신입 부원을 모집하고 있어요"}</h2>
                  <p>모집 안내와 지원 절차는 모집 페이지에서 확인해 주세요.</p>
                  <Link className={styles.joinCta} href="/recruit">
                    모집 안내 보기
                  </Link>
                </>
              ) : kakaoUrl ? (
                <>
                  <h2 id="join-title">{KAKAO_CHANNEL_COPY.title}</h2>
                  <p>{KAKAO_CHANNEL_COPY.description}</p>
                  <a className={styles.joinCta} href={kakaoUrl} target="_blank" rel="noopener noreferrer">
                    {KAKAO_CHANNEL_COPY.button}
                  </a>
                </>
              ) : (
                <>
                  <h2 id="join-title">{status === "upcoming" ? "다음 모집을 준비하고 있어요" : "지금은 모집 기간이 아니에요"}</h2>
                  <p>{nextNotice || "다음 모집 일정이 정해지면 인스타그램으로 알려드려요."}</p>
                </>
              )}
            </div>
            <footer className={styles.joinFoot}>
              <div>
                {email && <a href={`mailto:${email}`}>{email}</a>}
                <Link href="/privacy">개인정보 · 사진 안내</Link>
              </div>
              <div className={styles.joinBrand}>
                <strong>
                  {/* D-04: 홈에서는 공통 푸터가 없어 이 손 마크에 만든 사람 말풍선을 단다 */}
                  <MadeBy id="home-made-by" tone="dark" /> {clubName}
                </strong>
                <span>작은 실천이 모여 큰 변화를 만듭니다.</span>
              </div>
              <div>
                {/* 공통 푸터와 같은 원형 아이콘 버튼(찻잔 = 네이버 카페, 카메라 = 인스타그램) */}
                {(cafe || instagram) && (
                  <ul className={styles.joinSocial}>
                    {cafe && (
                      <li>
                        <a href={cafe} target="_blank" rel="noopener noreferrer" aria-label="하이하이 네이버 카페 열기">
                          <CafeIcon />
                        </a>
                      </li>
                    )}
                    {instagram && (
                      <li>
                        <a href={instagram} target="_blank" rel="noopener noreferrer" aria-label="하이하이 인스타그램 열기">
                          <CameraIcon />
                        </a>
                      </li>
                    )}
                  </ul>
                )}
                <span>
                  © {year} {clubName}
                </span>
              </div>
            </footer>
          </div>
        </div>
      </div>
    </section>
  );
}
