import Image from "next/image";
import Link from "next/link";
import { LandingScrollReveal } from "@/components/landing-scroll-reveal";
import { getSiteData } from "@/lib/db";
import { APPLICATION_URL } from "@/lib/links";

export const dynamic = "force-dynamic";

export default async function Home() {
  const data = await getSiteData();

  return <main className="landing-page">
    <LandingScrollReveal />
    <section className="landing-hero" aria-labelledby="landing-title">
      <div className="landing-hero-glow" aria-hidden />
      <div className="landing-hero-grid" aria-hidden />
      <div className="landing-hero-inner container">
        <p className="landing-hero-eyebrow">UNIVERSITY VOLUNTEER CLUB · HI-HIGH</p>
        <div className="landing-title-wrap">
          <h1 id="landing-title" className="landing-title"><span>HI</span><span className="landing-title-hyphen">-</span><span>HIGH</span></h1>
          <div className="landing-title-hand" aria-hidden><Image src="/images/hihigh-hand-logo.png" alt="" width={112} height={112} priority /></div>
        </div>
        <p className="landing-hero-lead">{data.tagline}</p>
        <div className="landing-hero-actions"><a className="landing-primary-link" href="#about">하이하이 알아보기 <span aria-hidden>↓</span></a><Link className="landing-secondary-link" href="/dashboard">우리의 기록 보기 <span aria-hidden>↗</span></Link></div>
      </div>
      <a href="#about" className="landing-scroll-cue" aria-label="동아리 소개로 스크롤"><span>SCROLL TO EXPLORE</span><span aria-hidden>↓</span></a>
    </section>

    <section className="landing-about">
      <div className="container">
        <div id="about" className="landing-about-heading"><div><p className="eyebrow" data-reveal>ABOUT HI-HIGH</p><h2 data-reveal>마음을 모아,<br/><em>더 높이</em> 함께해요.</h2></div><div className="landing-about-copy"><p data-reveal>{data.introduction}</p><a href={APPLICATION_URL} data-reveal>활동 함께하기 <span aria-hidden>↗</span></a></div></div>
        <div className="landing-team-heading"><div><p className="eyebrow" data-reveal>OUR TEAMS</p><h3 data-reveal>서로 다른 재능으로 함께</h3></div><span data-reveal>우리가 만들어 가는 하이하이</span></div>
        <div className="landing-team-grid">{data.departments.map((department, index) => <article className="landing-team-card" data-reveal key={department.id}><span className="landing-team-number">0{index + 1}</span><Image src="/images/hihigh-hand-logo.png" alt="" width={66} height={66}/><h4>{department.name}</h4><p>{department.description}</p></article>)}</div>
      </div>
    </section>

    <section className="landing-next" aria-labelledby="landing-faq-title">
      <div className="container">
        <div className="landing-faq-card">
          <p className="eyebrow" data-reveal>MORE ABOUT HI-HIGH</p>
          <h2 id="landing-faq-title" data-reveal>하이하이가 더 궁금한가요?</h2>
          <p className="landing-faq-description" data-reveal>처음 함께하는 방법부터 활동 일정까지,<br/>궁금한 이야기를 한곳에 모았어요.</p>
          <Link className="landing-faq-button" href="/faq" data-reveal>자주 묻는 질문 <span aria-hidden>↗</span></Link>
        </div>
      </div>
    </section>

    <section className="landing-contact" aria-labelledby="landing-contact-title">
      <div className="container landing-contact-inner">
        <div>
          <p className="eyebrow" data-reveal>CONTACT</p>
          <h2 id="landing-contact-title" data-reveal>하이하이와<br/>이야기 나눠요.</h2>
          <p data-reveal>궁금한 점이나 함께하고 싶은 이야기가 있다면 편하게 연락해 주세요.</p>
        </div>
        <div className="landing-contact-links">
          <a href="mailto:hihigh0909@naver.com" data-reveal><span>EMAIL</span><strong>hihigh0909@naver.com</strong><span aria-hidden>↗</span></a>
          <a href="https://www.instagram.com/hihigh__official/" target="_blank" rel="noopener noreferrer" data-reveal><span>INSTAGRAM</span><strong>@hihigh__official</strong><span aria-hidden>↗</span></a>
        </div>
      </div>
    </section>
  </main>;
}
