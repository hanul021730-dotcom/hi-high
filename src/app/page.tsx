import Link from "next/link";
import { LandingScrollReveal } from "@/components/landing-scroll-reveal";
import { getSiteData } from "@/lib/db";
import { APPLICATION_URL } from "@/lib/links";

export const dynamic = "force-dynamic";

export default async function Home() {
  const data = await getSiteData();

  return <main className="landing-page is-reveal-ready">
    <LandingScrollReveal />
    <noscript><style>{".landing-page [data-reveal]{opacity:1!important;transform:none!important;clip-path:none!important}"}</style></noscript>
    <section className="landing-hero" aria-labelledby="landing-title">
      <div className="landing-hero-planes" aria-hidden><span/><span/><span/></div>
      <div className="landing-hero-grid" aria-hidden />
      <div className="landing-hero-inner container">
        <p className="landing-hero-eyebrow">VOLUNTEER CLUB <span aria-hidden>✳</span> HI-HIGH</p>
        <div className="landing-title-wrap">
          <h1 id="landing-title" className="landing-title"><span>HI</span><span className="landing-title-hyphen">-</span><span>HIGH</span></h1>
        </div>
        <p className="landing-hero-lead">{data.tagline}</p>
        <div className="landing-hero-actions"><a className="landing-primary-link" href="#about">하이하이 알아보기 <span aria-hidden>↓</span></a><Link className="landing-secondary-link" href="/dashboard">우리의 기록 보기 <span aria-hidden>↗</span></Link></div>
        <div className="landing-hero-note" aria-hidden><span>SMALL ACTS,<br/>GOOD CHANGE.</span><i>↗</i></div>
      </div>
      <a href="#about" className="landing-scroll-cue" aria-label="동아리 소개로 스크롤"><span>SCROLL TO EXPLORE</span><span aria-hidden>↓</span></a>
    </section>

    <section className="landing-about">
      <div className="container">
        <div id="about" className="landing-about-heading"><div><p className="eyebrow" data-reveal="text">ABOUT HI-HIGH</p><h2><span className="landing-about-line" data-reveal="text">마음을 모아,</span><span className="landing-about-line" data-reveal="text"><em>더 높이</em> 함께해요.</span></h2></div><div className="landing-about-copy"><p data-reveal="text">{data.introduction}</p><a href={APPLICATION_URL} data-reveal="text">활동 함께하기 <span aria-hidden>↗</span></a></div></div>
        <div className="landing-team-heading"><div><p className="eyebrow" data-reveal="text">OUR TEAMS</p><h3 data-reveal="text">서로 다른 재능으로 함께</h3></div></div>
        <div className="landing-team-grid">{data.departments.map((department) => <article className="landing-team-card" data-reveal="card" key={department.id}><span className="landing-team-label">HI-HIGH TEAM</span><div><h4>{department.name}</h4><p>{department.description}</p></div></article>)}</div>
      </div>
    </section>

    <section className="landing-next" aria-labelledby="landing-faq-title">
      <div className="container">
        <div className="landing-faq-card">
          <p className="eyebrow" data-reveal="text">MORE ABOUT HI-HIGH</p>
          <h2 id="landing-faq-title" data-reveal="text">하이하이가 더 궁금한가요?</h2>
          <p className="landing-faq-description" data-reveal="text">처음 함께하는 방법부터 활동 일정까지,<br/>궁금한 이야기를 한곳에 모았어요.</p>
          <Link className="landing-faq-button" href="/faq" data-reveal="text">자주 묻는 질문 <span aria-hidden>↗</span></Link>
        </div>
      </div>
    </section>

  </main>;
}
