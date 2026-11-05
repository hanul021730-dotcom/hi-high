// SCR-P01 홈 버티컬 스크롤 스토리의 구간들 (FN-P01, P02, P04). 서버에서 그리고, 움직임은 StoryFlow가 data-* 속성으로 붙인다.
// data-rise: 줄 단위로 올라오는 글, data-anchor: 초록 선이 지나가는 자리, data-stage: 스크롤 진행도(--p)를 받는 구간, data-to: 올라가는 숫자.
import Link from "next/link";
import { EmptyState, ErrorNotice } from "@/components/common";
import { BubbleIcon, type Team } from "@/components/landing/team-desk";
import { COPY } from "@/lib/copy";
import { parseDate, weekdayOf } from "@/lib/format";
import type { ScheduleItem } from "@/lib/schemas/schedule";
import styles from "./story.module.css";

const PENDING = "집계 중";
const rise = (d: number) => ({ "data-rise": "", style: { "--d": d } as React.CSSProperties });
const fmt = (n: number) => n.toLocaleString("ko-KR");

export function StoryIntro({ intro, applyUrl }: { intro: string; applyUrl: string }) {
  return (
    <section id="about" className={styles.intro} aria-labelledby="story-about-title">
      <span className={styles.anchorPoint} data-anchor="start" aria-hidden />
      <div className={styles.introHead}>
        <p className="eyebrow" {...rise(0)}>
          ABOUT HI-HIGH
        </p>
        <h2 id="story-about-title" className={styles.introTitle}>
          <span {...rise(1)}>마음을 모아,</span>
          <span {...rise(2)}>
            <em>더 높이</em> 함께해요.
          </span>
        </h2>
      </div>
      <div className={styles.introCopy}>
        <p {...rise(3)}>{intro}</p>
        <a href={applyUrl} target="_blank" rel="noopener noreferrer" {...rise(4)}>
          활동 함께하기
        </a>
      </div>
    </section>
  );
}

export function StoryTeams({ teams }: { teams: Team[] }) {
  return (
    <section id="teams" className={styles.teams} aria-labelledby="story-teams-title">
      <div className={styles.indent}>
        <p className="eyebrow" {...rise(0)}>
          OUR TEAMS
        </p>
        <h2 id="story-teams-title" className={styles.sectionTitle} {...rise(1)}>
          서로 다른 재능으로 함께
        </h2>
      </div>
      <span className={styles.split} data-anchor="split" aria-hidden />
      <ul className={styles.depts}>
        {teams.map((team, i) => {
          const photos = team.photos.slice(0, 3);
          return (
            <li key={team.name} className={styles.dept} data-tint={team.tint}>
              <span className={styles.deptIcon} data-anchor="dept-icon" {...rise(i)}>
                <BubbleIcon tint={team.tint} />
              </span>
              <div className={styles.deptBody}>
                <h3 {...rise(i + 0.5)}>{team.name}</h3>
                <p className={styles.deptDesc} {...rise(i + 1)}>
                  {team.description}
                </p>
                <ul className={styles.tags} aria-label={`${team.name}이 했던 활동`} {...rise(i + 1.5)}>
                  {team.story.highlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <details className={styles.more} {...rise(i + 2)}>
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
              </div>
              <span className={styles.deptEnd} data-anchor="dept-end" aria-hidden />
            </li>
          );
        })}
      </ul>
      <span className={styles.merge} data-anchor="merge" aria-hidden />
    </section>
  );
}

export function StoryRecords({ foundedYear, currentYear, term, counts }: { foundedYear: number; currentYear: number; term: number; counts: number[] }) {
  const years = foundedYear ? Math.max(0, currentYear - foundedYear) : 0;
  const lastTerm = term || counts.length;
  const span = years + 1;
  const termAt = (year: number) => (lastTerm ? Math.max(1, Math.round((lastTerm * (year - foundedYear + 1)) / span)) : 0);
  const midYear = foundedYear + Math.floor(years / 2);
  const marks = foundedYear
    ? [
        { year: foundedYear, term: lastTerm ? 1 : 0 },
        { year: midYear, term: termAt(midYear) },
        { year: currentYear, term: lastTerm },
      ]
    : [null, null, null];
  return (
    <section id="records" className={styles.records} data-stage="records" aria-label="운영 기록">
      <dl className={styles.figures}>
        <div>
          <dt>운영 기간</dt>
          <dd>
            {foundedYear ? (
              <>
                <b data-to={years}>{years}</b>
                <small>년</small>
              </>
            ) : (
              <span className={styles.pending}>{PENDING}</span>
            )}
          </dd>
        </div>
        <div>
          <dt>운영 기수</dt>
          <dd>
            {lastTerm ? (
              <>
                <b data-to={lastTerm} data-from={1}>
                  {lastTerm}
                </b>
                <small>기</small>
              </>
            ) : (
              <span className={styles.pending}>{PENDING}</span>
            )}
          </dd>
        </div>
      </dl>
      <div className={styles.timeline}>
        {marks.map((mark, i) => (
          <div key={i} className={styles.mark} data-at={i}>
            {mark && (
              <p className={styles.markLabel}>
                <span>{mark.year}</span>
                {mark.term > 0 && <span>{mark.term}기</span>}
              </p>
            )}
            <span className={styles.node} data-anchor="node" aria-hidden />
          </div>
        ))}
      </div>
    </section>
  );
}

function Person({ i }: { i: number }) {
  return (
    <svg viewBox="0 0 24 32" className={styles.person} style={{ "--i": i } as React.CSSProperties} aria-hidden>
      <circle cx="12" cy="8" r="5.2" />
      <path d="M2.5 30.5v-5.2c0-5.4 4.2-9.3 9.5-9.3s9.5 3.9 9.5 9.3v5.2z" />
    </svg>
  );
}

export function StoryMembers({ members, total }: { members: number; total: number }) {
  const groups = [
    { key: "cum", label: "누적 활동 회원", value: total, icons: 40, className: styles.cum },
    { key: "cur", label: "현재 활동 회원", value: members, icons: 10, className: styles.cur },
  ];
  return (
    <section id="members" className={styles.members} data-stage="members" aria-label="회원 수">
      {groups.map((g) => (
        <div key={g.key} className={`${styles.group} ${g.className}${g.value ? "" : ` ${styles.idle}`}`} data-anchor={`group-${g.key}`}>
          <p className={styles.legend}>
            <Person i={-1} />
            {g.label}
          </p>
          <p className={styles.groupValue}>
            {g.value ? (
              <>
                <b data-to={g.value} data-locale="1">
                  {fmt(g.value)}
                </b>
                <small>명</small>
              </>
            ) : (
              <span className={styles.pending}>{PENDING}</span>
            )}
          </p>
          <div className={styles.people} style={{ "--n": g.icons } as React.CSSProperties}>
            {Array.from({ length: g.icons }, (_, i) => (
              <Person key={i} i={i} />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

export function StorySchedule({ result, applyUrl }: { result: { ok: boolean; items: ScheduleItem[] }; applyUrl: string }) {
  return (
    <section id="schedule" className={styles.schedule} aria-labelledby="story-schedule-title">
      <div className={styles.scheduleHead} data-anchor="schedule">
        <h2 id="story-schedule-title" className={styles.sectionTitle} {...rise(0)}>
          다가오는 일정
        </h2>
        <Link className={styles.textLink} href="/schedule" {...rise(1)}>
          전체 일정
        </Link>
      </div>
      {!result.ok ? (
        <div className={styles.indent}>
          <ErrorNotice title={COPY.scheduleFailed} description={COPY.scheduleFailedHint} href={applyUrl} linkLabel="신청 사이트에서 보기" />
        </div>
      ) : result.items.length ? (
        <ol className={styles.events}>
          {result.items.map((item, i) => {
            const d = parseDate(item.date);
            return (
              <li key={item.id} className={styles.event} {...rise(i)}>
                <span className={styles.dot} data-anchor="dot" aria-hidden />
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
        <div className={styles.indent}>
          <EmptyState title={COPY.emptySchedule} description="새 활동이 열리면 여기에 나와요." />
        </div>
      )}
    </section>
  );
}
