// SCR-P01 홈 (FN-P01~P06). 첫 화면 · 소개 · 부서 카드 · FAQ 카드는 codex/planning-redesign 디자인 그대로.
// 그 사이에 활동 갤러리(FN-P18, SCR-P03a) · 지표 · 활동왕 · 다가오는 일정 · 최근 활동(FN-P02~P05)을 넣고, 데이터는 시트 · HI-HIGH에서 읽는다.
import Link from "next/link";
import { ActivityCard } from "@/components/activity/activity-card";
import { ActivityGallery, type GalleryCardData } from "@/components/activity/gallery";
import { EmptyState, ErrorNotice } from "@/components/common";
import { LandingScrollReveal } from "@/components/landing-scroll-reveal";
import { ScheduleCard } from "@/components/schedule/schedule-card";
import { COPY } from "@/lib/copy";
import { formatMonth, formatShortDate, toParagraphs } from "@/lib/format";
import { getUpcomingSchedule } from "@/lib/hihigh";
import { getActivityStats, getPublishedActivities } from "@/lib/repo/activities";
import { getSiteConfig } from "@/lib/repo/config";
import { getGalleryActivities } from "@/lib/repo/gallery";
import { withCovers } from "@/lib/repo/images";
import type { ScheduleItem } from "@/lib/schemas/schedule";

export default async function Home() {
  const config = await getSiteConfig();
  const [{ items: recent }, stats, galleryItems, scheduleResult] = await Promise.all([
    getPublishedActivities({ page: 1 }),
    getActivityStats(),
    getGalleryActivities(),
    getUpcomingSchedule(3).then(
      (items) => ({ ok: true as const, items }),
      () => ({ ok: false as const, items: [] as ScheduleItem[] }),
    ),
  ]);
  const recentWithCover = await withCovers(recent.slice(0, 6));
  const gallery: GalleryCardData[] = galleryItems.map((a) => ({
    id: a.id,
    title: a.title,
    dept: a.dept,
    type: a.type,
    date: a.date,
    dateLabel: formatShortDate(a.date),
    href: a.instagramUrl ?? `/activities/${a.id}`,
    external: Boolean(a.instagramUrl),
    photos: a.photos.map((p, i) => ({ id: p.id, alt: `${a.title} 카드뉴스 ${i + 1}` })),
  }));
  const intro = toParagraphs(config.about_text)[0] ?? "";
  const showMvp = Boolean(config.mvp_month && config.mvp_name);
  const departments = [
    { name: "봉사부", description: config.dept_volunteer_desc },
    { name: "문화부", description: config.dept_culture_desc },
    { name: "홍보부", description: config.dept_promo_desc },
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
          <div className="landing-team-grid">
            {departments.map((department) => (
              <article className="landing-team-card" data-reveal="card" key={department.name}>
                <span className="landing-team-label">HI-HIGH TEAM</span>
                <div>
                  <h4>{department.name}</h4>
                  <p>{department.description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {gallery.length > 0 && (
        <section className="landing-gallery" aria-labelledby="gallery-title">
          <div className="container">
            <div className="section-head" data-reveal="text">
              <div>
                <p className="eyebrow">GALLERY</p>
                <h2 id="gallery-title">활동 갤러리</h2>
                <p className="gallery-sub">카드뉴스로 보는 하이하이 · 끌어서 넘기고, 올려 보면 펼쳐져요</p>
              </div>
              <Link className="text-link" href="/activities">
                활동 전체 보기 <span aria-hidden>→</span>
              </Link>
            </div>
          </div>
          <div className="container">
            <ActivityGallery items={gallery} />
          </div>
        </section>
      )}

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
