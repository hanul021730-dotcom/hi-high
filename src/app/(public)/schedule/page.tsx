// SCR-P05 일정 (FN-P12): HI-HIGH 신청 사이트 일정을 로드맵(오늘부터 앞으로 6개월, 달별 흐름) + 달력 + 목록으로. 실패하면 영역에서 안내.
// 상단 메뉴 "일정 ▾"의 로드맵 · 캘린더는 이 페이지의 #roadmap · #calendar로 이어진다.
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, ErrorNotice, PageHeader } from "@/components/common";
import { ScheduleCard } from "@/components/schedule/schedule-card";
import { COPY } from "@/lib/copy";
import { formatMonth, formatShortDate, shiftMonth, thisMonthKST, todayKST } from "@/lib/format";
import { getSchedule } from "@/lib/hihigh";
import { getSiteConfig } from "@/lib/repo/config";
import type { ScheduleItem } from "@/lib/schemas/schedule";

export const metadata: Metadata = { title: "일정" };

export default async function Schedule({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const [config, params] = await Promise.all([getSiteConfig(), searchParams]);
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(params.month ?? "") ? params.month! : thisMonthKST();
  const [year, monthNumber] = month.split("-").map(Number) as [number, number];
  const firstDay = new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();

  let all: ScheduleItem[] | null = null;
  try {
    all = await getSchedule();
  } catch {
    all = null;
  }
  const items = all ? all.filter((s) => s.date.startsWith(month)) : null;
  // 로드맵: 오늘부터 앞으로 6개월, 일정이 있는 달만 차례로
  const today = todayKST();
  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(thisMonthKST(), i));
  const roadmap = all
    ? months.map((m) => ({ month: m, items: all.filter((s) => s.date.startsWith(m) && s.date >= today).sort((a, b) => a.date.localeCompare(b.date)) })).filter((g) => g.items.length > 0)
    : null;

  return (
    <main>
      <PageHeader eyebrow="CALENDAR" title="하이하이의 일정" description="다가오는 모임과 봉사 활동을 확인하고, 신청은 신청 사이트에서 해요." />
      <section id="roadmap" className="container section compact schedule-anchor" aria-labelledby="roadmap-title">
        <div className="section-head">
          <div>
            <p className="eyebrow">ROADMAP</p>
            <h2 id="roadmap-title">앞으로의 흐름</h2>
          </div>
        </div>
        {roadmap === null ? (
          <ErrorNotice title={COPY.scheduleFailed} description={COPY.scheduleFailedHint} href={config.apply_url} linkLabel="신청 사이트에서 보기" />
        ) : roadmap.length === 0 ? (
          <EmptyState title="앞으로 등록된 일정이 없어요" description="새 활동이 올라오면 여기에 달별로 보여요." />
        ) : (
          <ol className="roadmap">
            {roadmap.map((g) => (
              <li key={g.month} className="roadmap-month">
                <h3>{formatMonth(g.month)}</h3>
                <ul>
                  {g.items.map((s) => (
                    <li key={s.id}>
                      <time dateTime={s.date}>{formatShortDate(s.date)}</time>
                      <span>{s.title}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </section>
      <section id="calendar" className="container section compact schedule-anchor">
        <div className="section-head">
          <div>
            <p className="eyebrow">MONTHLY VIEW</p>
            <h2>
              {year}년 {monthNumber}월
            </h2>
          </div>
          <div className="calendar-actions">
            <Link href={`/schedule?month=${shiftMonth(month, -1)}`} aria-label="이전 달">
              ←
            </Link>
            <Link href={`/schedule?month=${shiftMonth(month, 1)}`} aria-label="다음 달">
              →
            </Link>
            <a className="text-link" href={config.apply_url} target="_blank" rel="noopener noreferrer">
              신청 사이트 ↗
            </a>
          </div>
        </div>

        {items === null ? (
          <ErrorNotice title={COPY.scheduleFailed} description={COPY.scheduleFailedHint} href={config.apply_url} linkLabel="신청 사이트에서 보기" />
        ) : (
          <>
            <div className="calendar-grid">
              {["일", "월", "화", "수", "목", "금", "토"].map((day) => (
                <div className="calendar-weekday" key={day}>
                  {day}
                </div>
              ))}
              {Array.from({ length: firstDay }, (_, i) => (
                <div className="calendar-cell blank" key={`blank-${i}`} />
              ))}
              {Array.from({ length: days }, (_, i) => {
                const day = i + 1;
                const date = `${month}-${String(day).padStart(2, "0")}`;
                const events = items.filter((s) => s.date === date);
                return (
                  <div className="calendar-cell" key={date}>
                    <strong>{day}</strong>
                    {events.map((s) => (
                      <a key={s.id} href={config.apply_url} target="_blank" rel="noopener noreferrer" title={s.title}>
                        {s.title}
                      </a>
                    ))}
                  </div>
                );
              })}
            </div>
            <div className="section-head calendar-list-head">
              <h2>이달의 활동</h2>
            </div>
            <div className="activity-list">
              {items.length ? items.map((s) => <ScheduleCard key={s.id} item={s} applyUrl={config.apply_url} />) : <EmptyState title="이달에 등록된 일정이 없어요" description="다른 달을 확인하거나 다음 활동을 기다려 주세요." />}
            </div>
          </>
        )}
      </section>
    </main>
  );
}
