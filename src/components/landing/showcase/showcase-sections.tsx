// SCR-P01 홈 쇼케이스 구간 (FN-P01, P02, P04). 레퍼런스: Apple 제품 페이지 — 가운데 정렬, 스크롤로 채워지는 문단, 페이드업, 박스 없는 큰 숫자.
// data-scrub: 스크롤로 단어가 채워지는 구간(--p), data-up: 화면에 들어오면 한 번 올라오는 요소.
import Link from "next/link";
import { EmptyState, ErrorNotice } from "@/components/common";
import { BubbleIcon, type Team } from "@/components/landing/team-desk";
import { COPY } from "@/lib/copy";
import { parseDate, weekdayOf } from "@/lib/format";
import type { ScheduleItem } from "@/lib/schemas/schedule";
import styles from "./showcase.module.css";

const PENDING = "집계 중";
const up = (d = 0) => ({ "data-up": "", style: { "--d": d } as React.CSSProperties });
const fmt = (n: number) => n.toLocaleString("ko-KR");

/** 소개: 화면 가운데에 붙은 큰 문단의 단어가 스크롤에 맞춰 차례로 진해진다. */
export function ShowcaseIntro({ intro, applyUrl }: { intro: string; applyUrl: string }) {
  const words = intro.split(/\s+/).filter(Boolean);
  return (
    <section id="about" className={styles.intro} data-scrub data-tone="paper" style={{ "--n": words.length } as React.CSSProperties} aria-labelledby="showcase-about-title">
      <div className={styles.introStage}>
        <p className={styles.eyebrow}>ABOUT HI-HIGH</p>
        <h2 id="showcase-about-title" className={styles.introTitle}>
          <span>마음을 모아,</span> <span>
            <em>더 높이</em> 함께해요.
          </span>
        </h2>
        <p className={styles.scrubText}>
          {words.map((word, i) => (
            <span key={i} style={{ "--i": i } as React.CSSProperties}>
              {word}{" "}
            </span>
          ))}
        </p>
        <a className={styles.textLink} href={applyUrl} target="_blank" rel="noopener noreferrer">
          활동 함께하기
        </a>
      </div>
    </section>
  );
}

export function ShowcaseTeams({ teams }: { teams: Team[] }) {
  return (
    <section id="teams" className={styles.section} data-tone="leaf" aria-labelledby="showcase-teams-title">
      <header className={styles.head}>
        <p className={styles.eyebrow} {...up(0)}>
          OUR TEAMS
        </p>
        <h2 id="showcase-teams-title" className={styles.headline} {...up(1)}>
          서로 다른 재능으로 함께
        </h2>
      </header>
      <ul className={styles.teams}>
        {teams.map((team, i) => {
          const photos = team.photos.slice(0, 3);
          return (
            <li key={team.name} className={styles.team} {...up(i)}>
              <span className={styles.teamIcon}>
                <BubbleIcon tint={team.tint} />
              </span>
              <h3>{team.name}</h3>
              <p className={styles.teamDesc}>{team.description}</p>
              <ul className={styles.tags} aria-label={`${team.name}이 했던 활동`}>
                {team.story.highlights.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <details className={styles.more}>
                <summary>자세히 보기</summary>
                <div className={styles.moreBody}>
                  <p>{team.story.role}</p>
                  <p className={styles.perk}>
                    <b>혜택</b> {team.story.perk}
                  </p>
                  {photos.length > 0 && (
                    <div className={styles.photos}>
                      {photos.map((photo) => (
                        // 공개 활동 대표 사진(이미지 중계 API), 원본 비율 그대로
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={photo.id} src={`/api/img/${photo.id}?w=600`} alt={photo.title} loading="lazy" />
                      ))}
                    </div>
                  )}
                  {team.link &&
                    (team.link.external ? (
                      <a href={team.link.href} target="_blank" rel="noopener noreferrer">
                        {team.link.label}
                      </a>
                    ) : (
                      <Link href={team.link.href}>{team.link.label}</Link>
                    ))}
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** 숫자: 박스 없이 가운데 한 줄. 처음부터 최종 숫자다(올라가는 연출 없음). */
export function ShowcaseNumbers({
  foundedYear,
  currentYear,
  term,
  members,
  total,
}: {
  foundedYear: number;
  currentYear: number;
  term: number;
  members: number;
  total: number;
}) {
  const years = foundedYear ? Math.max(0, currentYear - foundedYear) : 0;
  const items = [
    { label: "운영 기간", value: foundedYear ? years : 0, unit: "년", sub: foundedYear ? `${foundedYear}—${currentYear}` : "" },
    { label: "운영 기수", value: term, unit: "기" },
    { label: "현재 활동 회원", value: members, unit: "명" },
    { label: "누적 활동 회원", value: total, unit: "명" },
  ];
  return (
    <section id="records" className={styles.section} data-tone="sage" aria-labelledby="showcase-numbers-title">
      <header className={styles.head}>
        <p className={styles.eyebrow} {...up(0)}>
          HI-HIGH IN NUMBERS
        </p>
        <h2 id="showcase-numbers-title" className={styles.headline} {...up(1)}>
          숫자로 보는 하이하이
        </h2>
      </header>
      <dl className={styles.numbers}>
        {items.map((item, i) => (
          <div key={item.label} className={styles.number} {...up(i)}>
            <dt>{item.label}</dt>
            <dd>
              {item.value ? (
                <>
                  <b>{fmt(item.value)}</b>
                  <small>{item.unit}</small>
                </>
              ) : (
                <span className={styles.pending}>{PENDING}</span>
              )}
            </dd>
            {item.sub && <dd className={styles.numberSub}>{item.sub}</dd>}
          </div>
        ))}
      </dl>
    </section>
  );
}

export function ShowcaseSchedule({ result, applyUrl }: { result: { ok: boolean; items: ScheduleItem[] }; applyUrl: string }) {
  return (
    <section id="schedule" className={styles.section} data-tone="mist" aria-labelledby="showcase-schedule-title">
      <header className={styles.head}>
        <p className={styles.eyebrow} {...up(0)}>
          UPCOMING
        </p>
        <h2 id="showcase-schedule-title" className={styles.headline} {...up(1)}>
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
