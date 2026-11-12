// SCR-P01 홈 (FN-P01~P06). 첫 화면 · 소개 · FAQ 카드는 codex/planning-redesign 디자인 그대로.
// 부서 소개는 하이하이 컴퓨터(TeamDesk, 폴더를 누르면 소개 창이 펼쳐짐), 그 아래 지표(운영 기간 · 운영 기수 · 현재 활동 회원 · 누적 활동 회원) · 다가오는 일정(FN-P02, P04). 데이터는 시트 · HI-HIGH에서 읽는다.
// 2026-11-04: 활동 갤러리(카드뉴스) 섹션은 /activities와 겹쳐서 뺐다.
// 2026-11-05: 최근 활동 · 활동왕 · 누적 활동(건) 카드를 뺐다.
// 2026-11-05 (실험 codex/design-apple): 첫 화면은 HI-HIGH 글자 그리기만. 아래는 About(숫자 줄) · 부서 카드 · 일정 · 후기 띠 · 소식 받기 마지막 화면(레퍼런스 BOAZ · grail · mandl).
import Image from "next/image";
import { HeroLogo } from "@/components/landing/hero-logo";
import { ShowcaseMotion } from "@/components/landing/showcase/showcase-motion";
import { ShowcaseAbout, ShowcaseJoin, ShowcaseReviews, ShowcaseTeams } from "@/components/landing/showcase/showcase-sections";
import type { Team } from "@/components/landing/team-desk";
import { DEPT_STORY } from "@/lib/copy";
import { splitExamples, splitLines } from "@/lib/dept-card";
import { todayKST, toParagraphs } from "@/lib/format";
import { recruitStatus } from "@/lib/recruit-status";
import { getPublishedActivities } from "@/lib/repo/activities";
import { getPublicReviews } from "@/lib/repo/reviews";
import { getSiteConfig } from "@/lib/repo/config";
import { withCovers } from "@/lib/repo/images";
import { parseTermCounts } from "@/lib/schemas/config";

export default async function Home() {
  const config = await getSiteConfig();
  const [{ items: recent }, volunteer, culture, reviews] = await Promise.all([
    getPublishedActivities(),
    getPublishedActivities({ dept: "봉사부" }),
    getPublishedActivities({ dept: "문화부" }),
    getPublicReviews().catch(() => []),
  ]);
  const [recentWithCover, volunteerCovers, cultureCovers] = await Promise.all([
    withCovers(recent.slice(0, 6)),
    withCovers(volunteer.items.slice(0, 6)),
    withCovers(culture.items.slice(0, 6)),
  ]);
  const intro = toParagraphs(config.about_text)[0] ?? "";
  const thisYear = Number(todayKST().slice(0, 4));
  const counts = parseTermCounts(config.term_member_counts);
  const photosOf = (items: { coverFileId: string | null; title: string }[]) =>
    items.filter((a) => a.coverFileId).map((a) => ({ id: a.coverFileId!, title: a.title }));
  const teams: Team[] = [
    {
      name: "봉사부",
      tint: "volunteer",
      description: config.dept_volunteer_desc,
      lead: splitLines(config.dept_volunteer_lead),
      examples: splitExamples(config.dept_volunteer_examples),
      count: volunteer.total,
      photos: photosOf(volunteerCovers),
      story: DEPT_STORY.봉사부,
      link: { href: "/activities?dept=봉사부", label: "봉사부 활동 보기" },
    },
    {
      name: "문화부",
      tint: "culture",
      description: config.dept_culture_desc,
      lead: splitLines(config.dept_culture_lead),
      examples: splitExamples(config.dept_culture_examples),
      count: culture.total,
      photos: photosOf(cultureCovers),
      story: DEPT_STORY.문화부,
      link: { href: "/activities?dept=문화부", label: "문화부 활동 보기" },
    },
    {
      name: "홍보부",
      tint: "promo",
      description: config.dept_promo_desc,
      lead: splitLines(config.dept_promo_lead),
      examples: splitExamples(config.dept_promo_examples),
      count: null,
      // 활동 카드 표지는 홍보부가 만든 카드뉴스다
      photos: photosOf(recentWithCover.slice(0, 6)),
      story: DEPT_STORY.홍보부,
      link: config.instagram_url ? { href: config.instagram_url, label: "인스타그램에서 보기", external: true } : null,
    },
  ];

  return (
    <main className="landing-page">
      <section className="landing-hero landing-hero--solo" data-snap="" aria-labelledby="landing-title">
        <div className="landing-hero-planes" aria-hidden>
          <span />
          <span />
          <span />
        </div>
        <div className="landing-hero-grid" aria-hidden />
        <div className="landing-hero-inner container">
          <div className="hero-logo" data-hero-logo>
            <span className="hero-logo-mark" data-hero-mark aria-hidden>
              <Image src="/images/hihigh-original-hand.png" alt="" width={400} height={376} priority />
            </span>
            <h1 id="landing-title" className="hero-logo-name">
              <span className="hero-sr">HI-HIGH</span>
              <span className="hero-type" aria-hidden>
                {"HI-HIGH".split("").map((ch, i, all) => (
                  <span key={i} data-last={i === all.length - 1 ? "" : undefined} style={{ "--i": i } as React.CSSProperties}>
                    {ch}
                  </span>
                ))}
              </span>
            </h1>
          </div>
          <p className="hero-sub">
            서울·수도권 대학생 연합 <span className="hero-sub-line">봉사&amp;버킷 동아리</span>
          </p>
        </div>
        <a className="hero-scroll" href="#about" aria-label="동아리 소개로 스크롤">
          <i aria-hidden />
          SCROLL
        </a>
      </section>

      <HeroLogo />
      <section className="landing-about landing-story landing-showcase">
        <div className="container">
          <ShowcaseMotion>
            <ShowcaseAbout
              intro={intro}
              foundedYear={config.founded_year}
              currentYear={thisYear}
              term={config.current_term || counts.length}
              members={config.member_count}
              total={config.total_member_count || counts.reduce((a, b) => a + b, 0)}
              termCounts={counts}
            />
            <ShowcaseTeams teams={teams} />
            <ShowcaseReviews reviews={reviews} />
            <ShowcaseJoin
              clubName={config.club_name}
              email={config.contact_email}
              instagram={config.instagram_url}
              year={String(thisYear)}
              kakaoUrl={config.kakao_channel_url}
              status={recruitStatus(config, todayKST())}
              term={config.recruit_term}
              nextNotice={config.recruit_next_notice}
            />
          </ShowcaseMotion>
        </div>
      </section>

    </main>
  );
}
