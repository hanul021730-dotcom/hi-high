// SCR-P01 홈 쇼케이스 구간 (FN-P01, P02, P04). 레퍼런스: BOAZ(About · Our Tracks · 후기 띠), grail-app.com(마지막 화면), mandl.design(배경색 전환).
// data-fill: 스크롤과 함께 단어가 채워지는 문단(--p, 되돌아감), data-count: 화면에 들어오며 올라가는 숫자, data-up: 한 번 올라오는 요소,
// data-tone: 구간 배경색, data-chapter: 오른쪽 진행 바의 구간 이름. 움직임은 ShowcaseMotion이 붙인다.
import Image from "next/image";
import Link from "next/link";
import { EmptyState, ErrorNotice } from "@/components/common";
import type { Team } from "@/components/landing/team-desk";
import { COPY } from "@/lib/copy";
import { parseDate, weekdayOf } from "@/lib/format";
import type { Review, ReviewDept } from "@/lib/schemas/review";
import type { ScheduleItem } from "@/lib/schemas/schedule";
import { JoinForm } from "./join-form";
import styles from "./showcase.module.css";
import { TeamCards } from "./team-cards";

const PENDING = "집계 중";
const up = (d = 0) => ({ "data-up": "", style: { "--d": d } as React.CSSProperties });
const fmt = (n: number) => n.toLocaleString("ko-KR");

/** About: 왼쪽 큰 제목, 오른쪽 스크롤로 채워지는 소개, 아래 숫자 줄(BOAZ About). */
export function ShowcaseAbout({
  intro,
  foundedYear,
  currentYear,
  term,
  members,
  total,
}: {
  intro: string;
  foundedYear: number;
  currentYear: number;
  term: number;
  members: number;
  total: number;
}) {
  const words = intro.split(/\s+/).filter(Boolean);
  const years = foundedYear ? Math.max(0, currentYear - foundedYear) : 0;
  const rows = [
    { label: "운영 기간", sub: foundedYear ? `SINCE ${foundedYear}` : "", value: foundedYear ? years : 0, unit: "년" },
    { label: "운영 기수", sub: "", value: term, unit: "기" },
    { label: "현재 활동 회원", sub: "", value: members, unit: "명" },
    { label: "누적 활동 회원", sub: "", value: total, unit: "명" },
  ];
  return (
    <section id="about" className={styles.about} data-tone="paper" data-chapter="About" aria-labelledby="about-title">
      <div className={styles.aboutTop}>
        <h2 id="about-title" className={styles.aboutTitle} {...up(0)}>
          About
          <br />
          HI-HIGH
        </h2>
        <p className={styles.fillText} data-fill style={{ "--n": words.length } as React.CSSProperties}>
          {words.map((word, i) => (
            <span key={i} style={{ "--i": i } as React.CSSProperties}>
              {word}{" "}
            </span>
          ))}
        </p>
      </div>
      <dl className={styles.rows}>
        {rows.map((row) => (
          <div key={row.label} className={styles.row}>
            <dt>
              {row.label}
              {row.sub && <small>{row.sub}</small>}
            </dt>
            <dd>
              {row.value ? (
                <>
                  <b data-count={row.value} data-locale="1">
                    {fmt(row.value)}
                  </b>
                  <small>{row.unit}</small>
                </>
              ) : (
                <span className={styles.pending}>{PENDING}</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function ShowcaseTeams({ teams }: { teams: Team[] }) {
  return (
    <section id="teams" className={styles.section} data-tone="leaf" data-chapter="Teams" aria-labelledby="teams-title">
      <header className={styles.head}>
        <p className={styles.eyebrow} {...up(0)}>
          Our Teams
        </p>
        <h2 id="teams-title" className={styles.headline} {...up(1)}>
          서로 다른 재능으로
          <br />
          함께 만들어요
        </h2>
      </header>
      <TeamCards teams={teams} />
    </section>
  );
}

export function ShowcaseSchedule({ result, applyUrl }: { result: { ok: boolean; items: ScheduleItem[] }; applyUrl: string }) {
  return (
    <section id="schedule" className={styles.section} data-tone="mist" data-chapter="Schedule" aria-labelledby="schedule-title">
      <header className={styles.head}>
        <p className={styles.eyebrow} {...up(0)}>
          Upcoming
        </p>
        <h2 id="schedule-title" className={styles.headline} {...up(1)}>
          다가오는 일정
        </h2>
        <Link className={styles.textLink} href="/schedule" {...up(2)}>
          전체 일정
        </Link>
      </header>
      {!result.ok ? (
        <div className={styles.narrow}>
          <ErrorNotice title={COPY.scheduleFailed} description={COPY.scheduleFailedHint} href={applyUrl} linkLabel="신청 사이트에서 보기" />
        </div>
      ) : result.items.length ? (
        <ol className={styles.events}>
          {result.items.map((item, i) => {
            const d = parseDate(item.date);
            return (
              <li key={item.id} className={styles.event} {...up(i)}>
                <time dateTime={item.date} className={styles.date}>
                  {d ? (
                    <>
                      <b>
                        {d.m}.{String(d.d).padStart(2, "0")}
                      </b>
                      <span>{weekdayOf(item.date)}</span>
                    </>
                  ) : (
                    <span>일정 미정</span>
                  )}
                </time>
                <div className={styles.eventBody}>
                  <p className={styles.eventTags}>
                    <span>{item.kind}</span>
                    {item.recruiting !== null && <span data-open={item.recruiting ? "" : undefined}>{item.recruiting ? "모집 중" : "마감"}</span>}
                  </p>
                  <h3>{item.title}</h3>
                  <p className={styles.eventMeta}>
                    {item.place ?? "장소 미정"} · {item.startTime ?? "시간 미정"}
                  </p>
                </div>
                <a className={styles.apply} href={applyUrl} target="_blank" rel="noopener noreferrer" aria-label={`${item.title} 신청하기`}>
                  신청하기
                </a>
              </li>
            );
          })}
        </ol>
      ) : (
        <div className={styles.narrow}>
          <EmptyState title={COPY.emptySchedule} description="새 활동이 열리면 여기에 나와요." />
        </div>
      )}
    </section>
  );
}

const ROWS: { dept: ReviewDept; word: string; dir: "right" | "left" }[] = [
  { dept: "봉사부", word: "VOLUNTEER", dir: "right" },
  { dept: "문화부", word: "CULTURE", dir: "left" },
  { dept: "홍보부", word: "PROMOTION", dir: "right" },
];

/** 후기 띠(BOAZ 후기 참고): 기울어진 띠 세 줄이 번갈아 반대로 흐른다. 부서마다 한 줄, 사이사이 큰 영문 부서명. */
export function ShowcaseReviews({ reviews }: { reviews: Review[] }) {
  if (reviews.length === 0) return null;
  return (
    <section id="reviews" className={styles.reviews} data-tone="sage" data-chapter="Moments" aria-labelledby="reviews-title">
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
              <div className={styles.bandTrack}>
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
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** 마지막 화면(grail-app.com 참고): 스크롤하면 진초록 화면이 아래에서 차오르고, 손 아이콘 · 소식 받기 · 하단 정보가 나온다. */
export function ShowcaseJoin({ clubName, email, instagram, year }: { clubName: string; email: string; instagram: string; year: string }) {
  const handle = instagram ? `@${instagram.replace(/\/+$/, "").split("/").pop()}` : "";
  return (
    <section id="join" className={styles.join} data-tone="paper" data-chapter="Join" data-reveal-stage aria-labelledby="join-title">
      <div className={styles.joinStage}>
        <div className={styles.joinCurtain} aria-hidden />
        <div className={styles.joinInner}>
          <div className={styles.joinTop}>
            <span>Get In Early</span>
            <span>CHAPTER 05</span>
          </div>
          <div className={styles.joinCenter}>
            <span className={styles.appIcon}>
              <Image src="/images/hihigh-original-hand.png" alt="" width={96} height={96} />
            </span>
            <h2 id="join-title">새 활동 소식을 먼저 받아 보세요</h2>
            <p>모집이 열리면 가장 먼저 알려 드릴게요.</p>
            <JoinForm />
          </div>
          <footer className={styles.joinFoot}>
            <div>
              {email && <a href={`mailto:${email}`}>{email}</a>}
              <Link href="/privacy">개인정보 · 사진 안내</Link>
            </div>
            <div className={styles.joinBrand}>
              <strong>
                <Image src="/images/hihigh-original-hand.png" alt="" width={28} height={28} /> {clubName}
              </strong>
              <span>작은 실천이 모여 큰 변화를 만듭니다.</span>
            </div>
            <div>
              {instagram && (
                <a href={instagram} target="_blank" rel="noopener noreferrer">
                  {handle}
                </a>
              )}
              <span>
                © {year} {clubName}
              </span>
            </div>
          </footer>
        </div>
      </div>
    </section>
  );
}
