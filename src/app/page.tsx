import Link from "next/link";
import Image from "next/image";
import { getSiteData } from "@/lib/db";
import { ActivityCard, EmptyState } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function Home() {
  const data = await getSiteData();
  const upcoming = [...data.activities].filter((a) => !a.date || a.date >= new Date().toISOString().slice(0, 10)).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 2);
  return <main>
    <section className="hero"><div className="container hero-grid"><div className="hero-copy"><span className="eyebrow light">UNIVERSITY VOLUNTEER CLUB · HI-HIGH</span><h1>마음을 모아,<br/><em>더 높이</em> 함께해요.</h1><p>{data.tagline}</p><div className="hero-actions"><Link className="button button-white" href="/apply">활동 함께하기 <span>↗</span></Link><Link className="text-link light-link" href="/about">하이하이 알아보기 <span>→</span></Link></div><div className="hero-note"><span className="pulse-dot"/>{data.heroNotice}</div></div><div className="hero-art"><div className="hero-art-glow"/><Image src="/images/high-five-hands.png" alt="서로 하이파이브하는 손바닥 캐릭터" width={650} height={480} priority className="hero-hands"/><span className="art-caption">GOOD THINGS<br/>HAPPEN TOGETHER</span></div></div></section>
    <section className="container section intro-section"><div><p className="eyebrow">WHAT WE DO</p><h2>우리의 작은 움직임이<br/>누군가의 큰 하루가 됩니다.</h2></div><div><p className="body-large">{data.introduction}</p><Link className="text-link" href="/about">동아리 이야기 더 보기 <span>→</span></Link></div></section>
    <section className="section tinted"><div className="container"><div className="section-head"><div><p className="eyebrow">UPCOMING</p><h2>다가오는 활동</h2></div><Link className="text-link" href="/activities">모든 활동 보기 <span>→</span></Link></div><div className="activity-list">{upcoming.length ? upcoming.map((a) => <ActivityCard key={a.id} activity={a}/>) : <EmptyState title="첫 활동을 준비하고 있어요" description="운영진이 일정을 등록하면 이곳에 표시됩니다."/>}</div></div></section>
    <section className="container section split-feature"><div className="feature-card peach"><span className="eyebrow">OUR IMPACT</span><div className="feature-symbol">↗</div><h3>함께한 시간을<br/>한눈에</h3><p>이달의 활동왕과 부서별 활동을 확인해 보세요.</p><Link href="/dashboard">대시보드 보기 →</Link></div><div className="feature-card purple"><span className="eyebrow">OPEN RECORD</span><Image src="/images/hihigh-hand-logo.png" alt="" width={140} height={140} className="feature-hand"/><h3>투명하게 기록하는<br/>우리의 활동</h3><p>공개된 회비 사용 내역을 확인할 수 있어요.</p><Link href="/dashboard#ledger">장부 확인하기 →</Link></div></section>
  </main>;
}
