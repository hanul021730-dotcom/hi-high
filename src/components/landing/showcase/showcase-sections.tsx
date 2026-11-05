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
import { MarqueeTrack } from "./marquee-track";
import { TeamChapters } from "./team-chapters";

const PENDING = "집계 중";
const up = (d = 0) => ({ "data-up": "", style: { "--d": d } as React.CSSProperties });
const fmt = (n: number) => n.toLocaleString("ko-KR");

/** About: 스크롤과 함께 채워지는 소개 → 시계 장면(운영 기간 · 운영 기수) → 사람 장면(누적 · 현재 활동 회원).
 *  시계: 기수가 시계의 시(時)처럼 둘레에 놓이고, 스크롤하면 바늘이 돌며 기수가 하나씩 켜지고 연도가 흐른다.
 *  사람: 스크롤할수록 사람 아이콘이 뿅뿅 튀어나오며 누적 인원이 늘어난다(아이콘 하나 = 여러 명). 현재 활동 회원은 따로 적는다. */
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
  const hours = Math.min(Math.max(term, 1), 24);
  const PEOPLE = 60;
  return (
    <section id="about" className={styles.about} data-tone="paper" data-chapter="About" aria-labelledby="about-title">
      <div className={styles.aboutIntro}>
        <p id="about-title" className={styles.eyebrow} {...up(0)}>
          About HI-HIGH
        </p>
        <p className={styles.fillText} data-fill style={{ "--n": words.length } as React.CSSProperties}>
          {words.map((word, i) => (
            <span key={i} style={{ "--i": i } as React.CSSProperties}>
              {word}{" "}
            </span>
          ))}
        </p>
      </div>

      <div className={styles.scene} data-scene="clock" style={{ "--hours": hours } as React.CSSProperties}>
        <div className={styles.sceneStage}>
          <div className={styles.clockInfo}>
            <p className={styles.sceneLabel}>운영 기간</p>
            <p className={styles.sceneValue}>
              {foundedYear ? (
                <>
                  <b data-scene-to={years}>{years}</b>
                  <small>년</small>
                </>
              ) : (
                <span className={styles.pending}>{PENDING}</span>
              )}
            </p>
            {foundedYear > 0 && (
              <p className={styles.yearRun}>
                {foundedYear}
                <span aria-hidden />
                <b data-scene-to={currentYear} data-from={foundedYear} data-plain="1">
                  {currentYear}
                </b>
              </p>
            )}
          </div>
          <div className={styles.clock} role="img" aria-label={term ? `운영 기수 ${term}기` : "운영 기수 집계 중"}>
            <svg viewBox="0 0 400 400" aria-hidden>
              <circle className={styles.clockFace} cx="200" cy="200" r="186" />
              <circle className={styles.clockArc} cx="200" cy="200" r="186" pathLength={1} />
              {Array.from({ length: hours }, (_, i) => {
                const a = ((i + 1) / hours) * Math.PI * 2;
                const x = 200 + Math.sin(a) * 150;
                const y = 200 - Math.cos(a) * 150;
                return (
                  <g key={i} className={styles.hour} style={{ "--h": i + 1 } as React.CSSProperties}>
                    <circle cx={200 + Math.sin(a) * 186} cy={200 - Math.cos(a) * 186} r="7" />
                    <text x={x} y={y} dy="0.35em" textAnchor="middle">
                      {i + 1}
                    </text>
                  </g>
                );
              })}
              <g className={styles.hand}>
                <line x1="200" y1="104" x2="200" y2="66" />
              </g>
            </svg>
            <div className={styles.clockCenter}>
              <p className={styles.sceneLabel}>운영 기수</p>
              <p className={styles.clockValue}>
                {term ? (
                  <>
                    <b data-scene-to={term} data-from={1}>
                      {term}
                    </b>
                    <small>기</small>
                  </>
                ) : (
                  <span className={styles.pending}>{PENDING}</span>
                )}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className={styles.scene} data-scene="people">
        <div className={`${styles.sceneStage} ${styles.peopleStage}`}>
          <div className={styles.peopleInfo}>
            <p className={styles.sceneLabel}>누적 활동 회원</p>
            <p className={styles.sceneValue}>
              {total ? (
                <>
                  <b data-scene-to={total} data-locale="1">
                    {fmt(total)}
                  </b>
                  <small>명</small>
                </>
              ) : (
                <span className={styles.pending}>{PENDING}</span>
              )}
            </p>
            <p className={styles.currentLine}>
              <span className={styles.curDot} aria-hidden />
              현재 활동 회원 <b>{members ? `${fmt(members)}명` : PENDING}</b>
            </p>
          </div>
          <div className={`${styles.people}${total ? "" : ` ${styles.peopleIdle}`}`} aria-hidden>
            {Array.from({ length: PEOPLE }, (_, i) => (
              <svg key={i} viewBox="0 0 24 30" className={styles.person} data-pop={i}>
                <circle cx="12" cy="7.5" r="5.2" />
                <path d="M2.5 29v-4.6c0-5.4 4.2-9.3 9.5-9.3s9.5 3.9 9.5 9.3V29z" />
              </svg>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function ShowcaseTeams({ teams }: { teams: Team[] }) {
  return (
    <section id="teams" className={`${styles.section} ${styles.teams}`} data-tone="leaf" data-chapter="Teams" aria-labelledby="teams-title">
      {/* 제목은 화면에 머물고, 아래에서 부서 무대가 판처럼 올라와 덮는다 */}
      <header className={`${styles.head} ${styles.teamsHead}`}>
        <p className={styles.eyebrow} {...up(0)}>
          Our Teams
        </p>
        <h2 id="teams-title" className={styles.headline} {...up(1)}>
          서로 다른 재능으로
          <br />
          함께 만들어요
        </h2>
        <ul className={styles.teamTags} aria-hidden>
          {teams.map((team, i) => (
            <li key={team.name} data-tint={team.tint} {...up(2 + i)}>
              <i />
              {team.name}
            </li>
          ))}
        </ul>
        <p className={styles.teamsHint} {...up(5)}>
          아래로 내리면 부서를 하나씩 만나요
        </p>
      </header>
      <TeamChapters teams={teams} />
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

/** 마지막 화면(grail-app.com 참고): 스크롤하면 진초록 판이 셔터처럼 아래에서 올라오고, 손 아이콘 · 소식 받기(영문) · 하단 정보가 나온다. */
export function ShowcaseJoin({ clubName, email, instagram, year }: { clubName: string; email: string; instagram: string; year: string }) {
  const handle = instagram ? `@${instagram.replace(/\/+$/, "").split("/").pop()}` : "";
  return (
    <section id="join" className={styles.join} data-tone="paper" data-chapter="Join" data-reveal-stage aria-labelledby="join-title">
      <div className={styles.joinStage}>
        <div className={styles.joinPanel}>
          <div className={styles.joinCurtain} aria-hidden />
          <div className={styles.joinInner}>
            <div className={styles.joinCenter}>
              <span className={styles.appIcon}>
                <Image src="/images/hihigh-original-hand.png" alt="" width={96} height={96} />
              </span>
              <h2 id="join-title">새 활동 소식을 가장 먼저 받아 보세요</h2>
              <p>모집이 열리면 메일로 바로 알려 드려요.</p>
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
      </div>
    </section>
  );
}
