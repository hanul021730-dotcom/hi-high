// SCR-P01 홈 (FN-P01~P06). 첫 화면 · 소개 · FAQ 카드는 codex/planning-redesign 디자인 그대로.
// 부서 소개는 하이하이 컴퓨터(TeamDesk, 폴더를 누르면 소개 창이 펼쳐짐), 그 아래 지표 · 활동왕 · 다가오는 일정 · 최근 활동(FN-P02~P05). 데이터는 시트 · HI-HIGH에서 읽는다.
// 2026-11-04: 활동 갤러리(카드뉴스) 섹션은 /activities와 겹쳐서 뺐다.
import Link from "next/link";
import { ActivityCard } from "@/components/activity/activity-card";
import { EmptyState, ErrorNotice } from "@/components/common";
import { LandingScrollReveal } from "@/components/landing-scroll-reveal";
import { TeamDesk, type Team } from "@/components/landing/team-desk";
import { ScheduleCard } from "@/components/schedule/schedule-card";
import { COPY, DEPT_STORY } from "@/lib/copy";
import { formatMonth, toParagraphs } from "@/lib/format";
import { getUpcomingSchedule } from "@/lib/hihigh";
import { getActivityStats, getPublishedActivities } from "@/lib/repo/activities";
import { getSiteConfig } from "@/lib/repo/config";
import { withCovers } from "@/lib/repo/images";
import type { ScheduleItem } from "@/lib/schemas/schedule";

export default async function Home() {
  const config = await getSiteConfig();
  const [{ items: recent }, stats, volunteer, culture, scheduleResult] = await Promise.all([
    getPublishedActivities({ page: 1 }),
    getActivityStats(),
    getPublishedActivities({ dept: "봉사부", page: 1 }),
    getPublishedActivities({ dept: "문화부", page: 1 }),
    getUpcomingSchedule(3).then(
      (items) => ({ ok: true as const, items }),
      () => ({ ok: false as const, items: [] as ScheduleItem[] }),
    ),
  ]);
  const [recentWithCover, volunteerCovers, cultureCovers] = await Promise.all([
    withCovers(recent.slice(0, 6)),
    withCovers(volunteer.items.slice(0, 3)),
    withCovers(culture.items.slice(0, 3)),
  ]);
  const intro = toParagraphs(config.about_text)[0] ?? "";
  const showMvp = Boolean(config.mvp_month && config.mvp_name);
  const photosOf = (items: { coverFileId: string | null; title: string }[]) =>
    items.filter((a) => a.coverFileId).map((a) => ({ id: a.coverFileId!, title: a.title }));
  const teams: Team[] = [
    {
      name: "봉사부",
      tint: "volunteer",
      description: config.dept_volunteer_desc,
      count: volunteer.total,
      photos: photosOf(volunteerCovers),
      story: DEPT_STORY.봉사부,
      link: { href: "/activities?dept=봉사부", label: "봉사부 활동 보기" },
    },
    {
      name: "문화부",
      tint: "culture",
      description: config.dept_culture_desc,
      count: culture.total,
      photos: photosOf(cultureCovers),
      story: DEPT_STORY.문화부,
      link: { href: "/activities?dept=문화부", label: "문화부 활동 보기" },
    },
    {
      name: "홍보부",
      tint: "promo",
      description: config.dept_promo_desc,
      count: null,
      // 활동 카드 표지는 홍보부가 만든 카드뉴스다
      photos: photosOf(recentWithCover.slice(0, 3)),
      story: DEPT_STORY.홍보부,
      link: config.instagram_url ? { href: config.instagram_url, label: "인스타그램에서 보기", external: true } : null,
    },
  ];

  return (
    <main className="landing-page">
      <LandingScrollReveal />
      <section className="landing-hero" aria-labelledby="landing-title">
        <div className="landing-hero-planes" aria-hidden>
          <span />
          <span />
          <span />
        </div>
        <div className="landing-hero-grid" aria-hidden />
        <div className="landing-hero-inner container">
          <p className="landing-hero-eyebrow">
            VOLUNTEER CLUB <span aria-hidden>✳</span> HI-HIGH
          </p>
          <div className="landing-title-wrap">
            <h1 id="landing-title" className="landing-title landing-title--brand">
              <span>HI-HIGH</span>
            </h1>
          </div>
          <p className="landing-hero-lead">{config.banner_subtitle}</p>
          <div className="landing-hero-actions">
            <a className="landing-primary-link" href="#about">
              하이하이 알아보기
            </a>
            <Link className="landing-secondary-link" href="/activities">
              우리의 기록 보기 <span aria-hidden>→</span>
            </Link>
          </div>
          <div className="landing-hero-note" aria-hidden>
            <span>
              SMALL ACTS,
              <br />
              GOOD CHANGE.
            </span>
            <i>↗</i>
          </div>
        </div>
        <a href="#about" className="landing-scroll-cue" aria-label="동아리 소개로 스크롤">
          <span>SCROLL TO EXPLORE</span>
          <span aria-hidden>↓</span>
        </a>
      </section>

      <section className="landing-about">
        <div className="container">
          <div id="about" className="landing-about-heading">
            <div>
              <p className="eyebrow" data-reveal="text">
                ABOUT HI-HIGH
              </p>
              <h2>
                <span className="landing-about-line" data-reveal="text">
                  마음을 모아,
                </span>
                <span className="landing-about-line" data-reveal="text">
                  <em>더 높이</em> 함께해요.
                </span>
              </h2>
            </div>
            <div className="landing-about-copy">
              <p data-reveal="text">{intro}</p>
              <a href={config.apply_url} target="_blank" rel="noopener noreferrer" data-reveal="text">
                활동 함께하기
              </a>
            </div>
          </div>
          <div className="landing-team-heading">
            <div>
              <p className="eyebrow" data-reveal="text">
                OUR TEAMS
              </p>
              <h3 data-reveal="text">서로 다른 재능으로 함께</h3>
            </div>
          </div>
          <TeamDesk teams={teams} about={intro} applyUrl={config.apply_url} />
        </div>
      </section>

      <section className="landing-records" aria-label="우리의 기록">
        <div className="container">
          <div className="stat-grid" data-reveal="text">
            <div className="stat-card violet">
              <span>활동 인원</span>
              <strong>
                {config.member_count || "—"}
                <small>명</small>
              </strong>
              <p>함께하는 부원</p>
            </div>
            <div className="stat-card peach">
              <span>창립</span>
              <strong>{config.founded_year || "—"}</strong>
              <p>이어 온 시간</p>
            </div>
            <div className="stat-card mint">
              <span>누적 활동</span>
              <strong>
                {stats.publishedCount}
                <small>건</small>
              </strong>
              <p>공개된 기록</p>
            </div>
          </div>

          {showMvp && (
            <div className="mvp-card" data-reveal="text">
              <p className="eyebrow">{formatMonth(config.mvp_month)}의 활동왕</p>
              <h2>
                {config.mvp_name} {config.mvp_dept && <small>· {config.mvp_dept}</small>}
              </h2>
              {config.mvp_reason && <p>{config.mvp_reason}</p>}
            </div>
          )}

          <div className="section-head" data-reveal="text">
            <div>
              <p className="eyebrow">UPCOMING</p>
              <h2>다가오는 일정</h2>
            </div>
            <Link className="text-link" href="/schedule">
              전체 일정 <span aria-hidden>→</span>
            </Link>
          </div>
          <div className="activity-list">
            {!scheduleResult.ok ? (
              <ErrorNotice title={COPY.scheduleFailed} description={COPY.scheduleFailedHint} href={config.apply_url} linkLabel="신청 사이트에서 보기" />
            ) : scheduleResult.items.length ? (
              scheduleResult.items.map((item) => <ScheduleCard key={item.id} item={item} applyUrl={config.apply_url} />)
            ) : (
              <EmptyState title={COPY.emptySchedule} description="새 활동이 열리면 여기에 나와요." />
            )}
          </div>

          {recentWithCover.length > 0 && (
            <>
              <div className="section-head" data-reveal="text">
                <div>
                  <p className="eyebrow">ARCHIVE</p>
                  <h2>최근 활동</h2>
                </div>
                <Link className="text-link" href="/activities">
                  아카이브 <span aria-hidden>→</span>
                </Link>
              </div>
              <div className="archive-grid">
                {recentWithCover.map((a, i) => (
                  <ActivityCard key={a.id} activity={a} priority={i < 2} />
                ))}
              </div>
            </>
          )}
        </div>
      </section>

      <section className="landing-next" aria-labelledby="landing-faq-title">
        <div className="container">
          <div className="landing-faq-card">
            <p className="eyebrow" data-reveal="text">
              MORE ABOUT HI-HIGH
            </p>
            <h2 id="landing-faq-title" data-reveal="text">
              하이하이가 더 궁금한가요?
            </h2>
            <p className="landing-faq-description" data-reveal="text">
              처음 함께하는 방법부터 활동 일정까지,
              <br />
              궁금한 이야기를 한곳에 모았습니다.
            </p>
            <Link className="landing-faq-button" href="/faq" data-reveal="text">
              자주 묻는 질문
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
