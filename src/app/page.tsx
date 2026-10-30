import Link from "next/link";
import { LandingScrollReveal } from "@/components/landing-scroll-reveal";
import { getSiteData } from "@/lib/db";
import { APPLICATION_URL } from "@/lib/links";
import { getApplicationSchedule } from "@/lib/application-schedule";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [data, applicationEvents] = await Promise.all([getSiteData(), getApplicationSchedule()]);
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
  const published = data.activities.filter((activity) => activity.published !== false);
  const upcoming = (applicationEvents ?? []).filter((activity) => activity.date >= today).slice(0, 3);
  const recent = [...published].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  const activityWinner = [...data.members].sort((a, b) => b.points - a.points)[0];
  const applicationUrl = data.applicationUrl || APPLICATION_URL;

  return <main className="landing-page">
    <LandingScrollReveal />
    <section className="landing-hero" aria-labelledby="landing-title">
      <div className="landing-hero-planes" aria-hidden><span/><span/><span/></div>
      <div className="landing-hero-grid" aria-hidden />
      <div className="landing-hero-inner container">
        <p className="landing-hero-eyebrow">VOLUNTEER CLUB <span aria-hidden>✳</span> HI-HIGH</p>
        <div className="landing-title-wrap">
          <h1 id="landing-title" className={`landing-title${data.bannerTitle === "HI-HIGH" ? " landing-title--brand" : ""}`}>{data.bannerTitle === "HI-HIGH" ? <><span>HI</span><span className="landing-title-hyphen">-</span><span>HIGH</span></> : <span>{data.bannerTitle || "HI-HIGH"}</span>}</h1>
        </div>
        <p className="landing-hero-lead">{data.bannerSubtitle || data.tagline}</p>
        <div className="landing-hero-actions"><a className="landing-primary-link" href="#about">하이하이 알아보기</a><Link className="landing-secondary-link" href="/dashboard">우리의 기록 보기 <span aria-hidden>→</span></Link></div>
        <div className="landing-hero-note" aria-hidden><span>SMALL ACTS,<br/>GOOD CHANGE.</span><i>↗</i></div>
      </div>
      <a href="#about" className="landing-scroll-cue" aria-label="동아리 소개로 스크롤"><span>SCROLL TO EXPLORE</span><span aria-hidden>↓</span></a>
    </section>

    <section className="landing-about">
      <div className="container">
        <div id="about" className="landing-about-heading"><div><p className="eyebrow" data-reveal="text">ABOUT HI-HIGH</p><h2><span className="landing-about-line" data-reveal="text">마음을 모아,</span><span className="landing-about-line" data-reveal="text"><em>더 높이</em> 함께해요.</span></h2></div><div className="landing-about-copy"><p data-reveal="text">{data.introduction}</p><a href={applicationUrl} target="_blank" rel="noopener noreferrer" data-reveal="text">활동 함께하기</a></div></div>
        <div className="landing-team-heading"><div><p className="eyebrow" data-reveal="text">OUR TEAMS</p><h3 data-reveal="text">서로 다른 재능으로 함께</h3></div></div>
        <div className="landing-team-grid">{data.departments.map((department) => <article className="landing-team-card" data-reveal="card" key={department.id}><span className="landing-team-label">HI-HIGH TEAM</span><div><h4>{department.name}</h4><p>{department.description}</p></div></article>)}</div>
      </div>
    </section>

    <section className="landing-discover" aria-labelledby="discover-title">
      <div className="container">
        <div className="discover-heading"><p className="eyebrow" data-reveal="text">WHAT WE DO</p><h2 id="discover-title" data-reveal="text">함께한 일들이<br/><em>기록이 됩니다.</em></h2><p data-reveal="text">활동을 둘러보고, 앞으로의 일정을 확인하고, 하이하이의 기록을 나눠 보세요.</p></div>
        <div className="discover-metrics" data-reveal="card">
          {data.memberCount > 0 && <div><strong>{data.memberCount.toLocaleString("ko-KR")}<small>명</small></strong><span>함께하는 인원</span></div>}
          {data.foundedYear > 0 && <div><strong>{data.foundedYear}</strong><span>하이하이 시작</span></div>}
          <div><strong>{published.length}<small>건</small></strong><span>공개된 활동</span></div>
        </div>
        <div className="discover-columns">
          <section className="discover-block" data-reveal="card"><div className="discover-block-title"><div><p className="eyebrow">NEXT TOGETHER</p><h3>다가오는 일정</h3></div><Link href="/calendar">전체 일정 보기 <span aria-hidden>→</span></Link></div>{upcoming.length ? upcoming.map((activity) => <Link className="discover-event" href="/calendar" key={activity.id}><time dateTime={activity.date}>{activity.date.slice(5).replace("-", ".")}</time><span><b>{activity.title}</b><small>{activity.type} · {activity.place || "장소 안내 예정"}</small></span><span className="discover-event-status">{activity.status === "open" ? "모집 중" : activity.status === "waitlist" ? "대기 가능" : "마감"}</span></Link>) : <div className="discover-empty">예정된 일정이 아직 없습니다.<a href={applicationUrl} target="_blank" rel="noopener noreferrer">신청 사이트에서 확인하기</a></div>}</section>
          <section className="discover-block discover-mvp" data-reveal="card"><p className="eyebrow">MONTHLY HIGHLIGHT</p><h3>이달의 활동왕</h3>{activityWinner ? <><strong>{activityWinner.name}</strong><p>{activityWinner.department} · 함께한 마음을 기록합니다.</p></> : <><strong>함께한 순간을 기다려요</strong><p>운영진이 이번 달의 활동왕을 등록하면 이곳에서 소개합니다.</p></>}<Link href="/dashboard">우리의 기록 보기 <span aria-hidden>→</span></Link></section>
        </div>
        <div className="discover-recent"><div className="discover-block-title" data-reveal="text"><div><p className="eyebrow">OUR ARCHIVE</p><h3>최근 활동</h3></div><Link href="/activities">아카이브 전체 보기 <span aria-hidden>→</span></Link></div>{recent.length ? <div className="discover-recent-grid">{recent.map((activity) => <Link key={activity.id} href={activity.instagramUrl || `/activities/${encodeURIComponent(activity.id)}`} target={activity.instagramUrl ? "_blank" : undefined} rel={activity.instagramUrl ? "noopener noreferrer" : undefined} className="discover-recent-card" data-reveal="card" aria-label={`${activity.title} ${activity.instagramUrl ? "인스타그램 게시글 보기" : "활동 자세히 보기"}`}><div className="discover-recent-image">{activity.thumbnailUrl || activity.images?.[0] ? <img src={activity.thumbnailUrl || activity.images?.[0]} alt=""/> : <span>HI-HIGH</span>}</div><span>{activity.department || "하이하이"} · {activity.date}</span><h4>{activity.title}</h4></Link>)}</div> : <div className="discover-empty" data-reveal="text">첫 활동 기록을 준비하고 있습니다. 새로운 기록이 공개되면 이곳에서 만날 수 있어요.</div>}</div>
      </div>
    </section>

    <section className="landing-next" aria-labelledby="landing-faq-title">
      <div className="container">
        <div className="landing-faq-card">
          <p className="eyebrow" data-reveal="text">MORE ABOUT HI-HIGH</p>
          <h2 id="landing-faq-title" data-reveal="text">하이하이가 더 궁금한가요?</h2>
          <p className="landing-faq-description" data-reveal="text">처음 함께하는 방법부터 활동 일정까지,<br/>궁금한 이야기를 한곳에 모았습니다.</p>
          <Link className="landing-faq-button" href="/faq" data-reveal="text">자주 묻는 질문</Link>
        </div>
      </div>
    </section>

  </main>;
}
