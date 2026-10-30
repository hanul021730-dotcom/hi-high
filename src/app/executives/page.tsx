import type { Metadata } from "next";
import { getSiteData } from "@/lib/db";
import { LeadershipView } from "./leadership-view";
import "./executives.css";

export const metadata: Metadata = {
  title: "역대 임원진",
  description: "하이하이를 이어 온 역대 임원진을 소개합니다.",
};

export const dynamic = "force-dynamic";

export default async function ExecutivesPage() {
  const data = await getSiteData();
  return <><LeadershipView staff={data.staff} currentTerm={data.currentTerm}/>{data.history.length > 0 && <section className="container history-section"><p className="eyebrow">OUR STORY</p><h2>하이하이의 발자취</h2><div className="history-list">{[...data.history].sort((a, b) => b.year.localeCompare(a.year) || a.order - b.order).map((item) => <div key={item.id}><strong>{item.year}</strong><p>{item.text}</p></div>)}</div></section>}</>;
}
