import type { Metadata } from "next";
import Link from "next/link";
import { getSiteData } from "@/lib/db";
import { EmptyState, PageHeader } from "@/components/ui";
import { APPLICATION_URL } from "@/lib/links";
import { getApplicationSchedule } from "@/lib/application-schedule";

export const metadata: Metadata = { title: "일정" };
export const dynamic = "force-dynamic";

export default async function Calendar({ searchParams }: { searchParams: Promise<{ month?: string; view?: string; day?: string }> }) {
  const [data, applicationEvents] = await Promise.all([getSiteData(), getApplicationSchedule()]);
  const params = await searchParams;
  const currentMonth = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" }).slice(0, 7);
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(params.month ?? "") ? params.month! : currentMonth;
  const view = params.view === "month" ? "month" : "list";
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
  const [year, monthNumber] = month.split("-").map(Number);
  const firstDay = new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const prev = new Date(Date.UTC(year, monthNumber - 2, 1)).toISOString().slice(0, 7);
  const next = new Date(Date.UTC(year, monthNumber, 1)).toISOString().slice(0, 7);
  const activities = (applicationEvents ?? []).filter((a) => a.date.startsWith(month));
  const selectedDay = /^\d{4}-\d{2}-\d{2}$/.test(params.day || "") && params.day?.startsWith(month) ? params.day : "";
  const visible = view === "list" ? activities.filter((activity) => activity.date >= today) : selectedDay ? activities.filter((activity) => activity.date === selectedDay) : activities;
  const applicationUrl = data.applicationUrl || APPLICATION_URL;
  return <main className="schedule-page"><PageHeader eyebrow="CALENDAR" title="하이하이의 일정" description="활동 신청 사이트에 올라온 일정을 확인하고 신청하세요."/><section className="container section compact"><div className="schedule-toolbar"><div><p className="eyebrow">UPCOMING EVENTS</p><h2>{year}년 {monthNumber}월</h2></div><div className="schedule-toolbar-actions"><div className="schedule-view-switch"><Link className={view === "list" ? "selected" : ""} href={`/calendar?month=${month}&view=list`}>목록</Link><Link className={view === "month" ? "selected" : ""} href={`/calendar?month=${month}&view=month`}>달력</Link></div><div className="schedule-month-switch"><Link href={`/calendar?month=${prev}&view=${view}`} aria-label="이전 달">←</Link><Link href={`/calendar?month=${next}&view=${view}`} aria-label="다음 달">→</Link></div></div></div>{view === "month" && <div className="calendar-grid schedule-calendar">{["일", "월", "화", "수", "목", "금", "토"].map((day) => <div className="calendar-weekday" key={day}>{day}</div>)}{Array.from({ length: firstDay }, (_, i) => <div className="calendar-cell blank" key={`blank-${i}`}/>)}{Array.from({ length: days }, (_, i) => { const day = i + 1; const date = `${month}-${String(day).padStart(2, "0")}`; const events = activities.filter((a) => a.date === date); return <Link className={`calendar-cell schedule-day${date === selectedDay ? " selected" : ""}${date < today ? " past" : ""}`} href={`/calendar?month=${month}&view=month&day=${date}`} key={date} aria-label={`${date}, 일정 ${events.length}건`}><strong>{day}</strong>{events.length > 0 && <span className="schedule-day-dot" aria-hidden/>}<small>{events[0]?.title}</small></Link>; })}</div>}<div className="schedule-list-head"><h3>{view === "month" && selectedDay ? `${selectedDay.replaceAll("-", ".")}의 일정` : view === "list" ? "예정된 활동" : "이달의 활동"}</h3><a href={applicationUrl} target="_blank" rel="noopener noreferrer">신청 사이트에서 보기 <span aria-hidden>→</span></a></div><div className="schedule-list">{visible.length ? visible.map((activity) => <article className="schedule-event" key={activity.id}><time dateTime={activity.date}><strong>{activity.date.slice(8)}</strong><small>{activity.date.slice(5, 7)}월</small></time><div><span className="tag">{activity.type}</span><h4>{activity.title}</h4><p>{activity.time || "시간 안내 예정"} · {activity.place || "장소 안내 예정"}</p></div><span className="schedule-event-status">{activity.status === "open" ? "모집 중" : activity.status === "waitlist" ? "대기 가능" : "마감"}</span><a href={applicationUrl} target="_blank" rel="noopener noreferrer">신청하기</a></article>) : <EmptyState title={applicationEvents === null ? "일정을 불러오지 못했습니다" : "예정된 활동이 없어요"} description="활동 신청 사이트에서 최신 일정을 확인해 주세요."/>}</div></section></main>;
}
