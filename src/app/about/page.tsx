import type { Metadata } from "next";
import Image from "next/image";
import { getSiteData } from "@/lib/db";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "동아리 소개" };
export const dynamic = "force-dynamic";

export default async function About() {
  const data = await getSiteData();
  return <main><PageHeader eyebrow="ABOUT US" title="안녕하세요, 하이하이입니다." description={data.introduction}/><section className="container section"><div className="section-head"><div><p className="eyebrow">OUR TEAMS</p><h2>각자의 재능으로 함께해요</h2></div></div><div className="department-grid">{data.departments.map((d, index) => <article key={d.id} className={`department-card ${d.color}`}><span className="department-number">0{index + 1}</span><div className="department-icon"><Image src="/images/hihigh-hand-logo.png" width={72} height={72} alt="" /></div><h3>{d.name}</h3><p>{d.description}</p></article>)}</div></section><section className="container section about-contact"><div><p className="eyebrow">CONTACT</p><h2>함께하고 싶은 마음이 있나요?</h2></div><a className="button button-dark" href={`mailto:${data.contactEmail}`}>{data.contactEmail} ↗</a></section></main>;
}
