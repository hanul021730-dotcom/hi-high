// SCR-P01 홈 버티컬 스크롤 스토리의 구간들 (FN-P01, P02, P04). 서버에서 그리고, 움직임은 StoryFlow가 data-* 속성으로 붙인다.
// 가운데로 내려오는 선이 글 블록(data-block) 앞에서 끊기고 블록 아래 가운데에서 다시 이어진다.
// data-rise: 줄 단위로 올라오는 글, data-anchor: 선이 닿는 자리, data-stage: 진행도(--p)를 받는 구간, data-to: 올라가는 숫자.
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

function Chapter({ label, n }: { label: string; n: number }) {
  return (
    <div className={styles.chapter} aria-hidden>
      <span>{label}</span>
      <span>CHAPTER {String(n).padStart(2, "0")}</span>
    </div>
  );
}

export function StoryIntro({ intro, applyUrl }: { intro: string; applyUrl: string }) {
  return (
    <section id="about" className={styles.intro} aria-labelledby="story-about-title">
      <span className={styles.anchorPoint} data-anchor="start" aria-hidden />
      <Chapter label="ABOUT HI-HIGH" n={1} />
      <div className={styles.block} data-block>
        <h2 id="story-about-title" className={styles.display}>
          <span {...rise(0)}>마음을 모아,</span>
          <span {...rise(1)}>
            <em>더 높이</em> 함께해요.
          </span>
        </h2>
        <p className={styles.lead} {...rise(2)}>
          {intro}
        </p>
        <a className={styles.underline} href={applyUrl} target="_blank" rel="noopener noreferrer" {...rise(3)}>
          활동 함께하기
        </a>
      </div>
    </section>
  );
}

export function StoryTeams({ teams }: { teams: Team[] }) {
  return (
    <section id="teams" className={styles.teams} aria-labelledby="story-teams-title">
      <Chapter label="OUR TEAMS" n={2} />
      <div className={styles.block} data-block>
        <h2 id="story-teams-title" className={styles.sectionTitle} {...rise(0)}>
          서로 다른 재능으로 함께
        </h2>
      </div>
      <ul className={styles.depts}>
        {teams.map((team, i) => {
          const photos = team.photos.slice(0, 3);
          return (
            <li key={team.name} className={styles.dept} data-tint={team.tint}>
              <span className={styles.deptIcon} data-anchor="dept-icon">
                <BubbleIcon tint={team.tint} />
              </span>
              <div className={styles.deptBody} data-anchor="dept-body">
                <h3 {...rise(i * 0.5)}>{team.name}</h3>
                <p className={styles.deptDesc} {...rise(i * 0.5 + 1)}>
                  {team.description}
                </p>
                <ul className={styles.tags} aria-label={`${team.name}이 했던 활동`} {...rise(i * 0.5 + 1.5)}>
                  {team.story.highlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <details className={styles.more} {...rise(i * 0.5 + 2)}>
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
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** 운영 기록: 화면에 잠깐 머무는 장면. 배경의 큰 연도가 시작 연도에서 올해로, 가로선이 차오르며 운영 기간 · 운영 기수가 올라간다. 다 찬 상태가 화면에 남은 뒤 지나간다. */
export function StoryRecords({ foundedYear, currentYear, term, counts }: { foundedYear: number; currentYear: number; term: number; counts: number[] }) {
  const years = foundedYear ? Math.max(0, currentYear - foundedYear) : 0;
  const lastTerm = term || counts.length;
  const midYear = foundedYear + Math.floor(years / 2);
  const marks = foundedYear ? [foundedYear, midYear, currentYear] : [];
  return (
    <section id="records" className={styles.scene} data-block data-stage="records" aria-label="운영 기록">
      <div className={styles.sceneStage}>
        {foundedYear > 0 && (
          <p className={styles.bigYear} aria-hidden>
            <span data-to={currentYear} data-from={foundedYear} data-plain="1">
              {currentYear}
            </span>
          </p>
        )}
        <Chapter label="RECORD" n={3} />
        <div className={styles.sceneBody}>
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
          {marks.length > 0 && (
            <div className={styles.timeline}>
              <span className={styles.trackRail} aria-hidden />
              <span className={styles.trackFill} aria-hidden />
              {marks.map((year, i) => (
                <div key={i} className={styles.mark} data-at={i}>
                  <span className={styles.node} data-node={i / 2} aria-hidden />
                  <span className={styles.markYear}>{year}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/** 회원 수: 숫자만 올라간다. 누적과 현재는 집계 기준이 달라 따로 둔다. 가운데로 선이 지나간다. */
export function StoryMembers({ members, total }: { members: number; total: number }) {
  const groups = [
    { key: "cum", label: "누적 활동 회원", value: total },
    { key: "cur", label: "현재 활동 회원", value: members },
  ];
  return (
    <section id="members" className={styles.members} data-stage="members" aria-label="회원 수">
      <Chapter label="MEMBERS" n={4} />
      <div className={styles.memberRow}>
        {groups.map((g) => (
          <div key={g.key} className={styles.group} data-group={g.key}>
            <p className={styles.legend} {...rise(0)}>
              {g.label}
            </p>
            <p className={styles.groupValue} {...rise(1)}>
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
          </div>
        ))}
      </div>
    </section>
  );
}

export function StorySchedule({ result, applyUrl }: { result: { ok: boolean; items: ScheduleItem[] }; applyUrl: string }) {
  return (
    <section id="schedule" className={styles.schedule} aria-labelledby="story-schedule-title">
      <Chapter label="UPCOMING" n={5} />
      <div className={styles.block} data-block data-anchor="schedule">
        <h2 id="story-schedule-title" className={styles.sectionTitle} {...rise(0)}>
          다가오는 일정
        </h2>
      </div>
      {!result.ok ? (
        <div className={styles.narrow}>
          <ErrorNotice title={COPY.scheduleFailed} description={COPY.scheduleFailedHint} href={applyUrl} linkLabel="신청 사이트에서 보기" />
        </div>
      ) : result.items.length ? (
        <ol className={styles.events}>
          {result.items.map((item, i) => {
            const d = parseDate(item.date);
            return (
              <li key={item.id} className={styles.event} {...rise(i)}>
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
      <div className={styles.more2}>
        <Link className={styles.underline} href="/schedule">
          전체 일정
        </Link>
      </div>
    </section>
  );
}
