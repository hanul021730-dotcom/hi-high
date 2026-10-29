import type { Metadata } from "next";
import Link from "next/link";
import { getSiteData } from "@/lib/db";
import { EmptyState, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "일정" };
export const dynamic = "force-dynamic";

export default async function Calendar({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const data = await getSiteData();
  const params = await searchParams;
  const currentMonth = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" }).slice(0, 7);
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(params.month ?? "") ? params.month! : currentMonth;
  const [year, monthNumber] = month.split("-").map(Number);
  const firstDay = new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const prev = new Date(Date.UTC(year, monthNumber - 2, 1)).toISOString().slice(0, 7);
  const next = new Date(Date.UTC(year, monthNumber, 1)).toISOString().slice(0, 7);
  const activities = [...data.activities].filter((a) => a.date.startsWith(month)).sort((a, b) => a.date.localeCompare(b.date));
  const calendarLink = data.externalLinks.find((item) => item.title.includes("캘린더"));
  return <main><PageHeader eyebrow="CALENDAR" title="하이하이의 일정" description="다가오는 모임과 봉사 활동을 확인하세요."/><section className="container section compact"><div className="section-head"><div><p className="eyebrow">MONTHLY VIEW</p><h2>{year}년 {monthNumber}월</h2></div><div className="calendar-actions"><Link href={`/calendar?month=${prev}`} aria-label="이전 달">←</Link><Link href={`/calendar?month=${next}`} aria-label="다음 달">→</Link>{calendarLink?.url && <a className="text-link" href={calendarLink.url} target="_blank" rel="noopener noreferrer">Google Calendar ↗</a>}</div></div><div className="calendar-grid">{["일", "월", "화", "수", "목", "금", "토"].map((day) => <div className="calendar-weekday" key={day}>{day}</div>)}{Array.from({ length: firstDay }, (_, i) => <div className="calendar-cell blank" key={`blank-${i}`}/>)}{Array.from({ length: days }, (_, i) => { const day = i + 1; const date = `${month}-${String(day).padStart(2, "0")}`; const events = activities.filter((a) => a.date === date); return <div className="calendar-cell" key={date}><strong>{day}</strong>{events.map((a) => <Link key={a.id} href={`/apply?activity=${encodeURIComponent(a.id)}`} title={a.title}>{a.title}</Link>)}</div>; })}</div><div className="section-head calendar-list-head"><h2>이달의 활동</h2></div><div className="timeline">{activities.length ? activities.map((a) => <article key={a.id} className="timeline-row"><div className="timeline-date">{a.date}</div><div><span className="tag">{a.department}</span><h3>{a.title}</h3><p>{a.time} · {a.place}</p></div><Link href={`/apply?activity=${encodeURIComponent(a.id)}`} className="text-link">자세히 →</Link></article>) : <EmptyState title="이달에 등록된 일정이 없어요" description="다른 달을 확인하거나 다음 활동을 기다려 주세요."/>}</div></section></main>;
}
