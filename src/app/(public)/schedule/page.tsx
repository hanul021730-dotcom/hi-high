// SCR-P05 일정 · 캘린더 탭 (FN-P12): HI-HIGH 신청 사이트 일정을 달력 + 이달 목록으로. 실패하면 영역에서 안내.
// 로드맵은 별도 탭(/schedule/roadmap). 상단 메뉴 "일정 ▾"의 로드맵 · 캘린더가 각각 이어진다.
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, ErrorNotice, PageHeader } from "@/components/common";
import { ScheduleCard } from "@/components/schedule/schedule-card";
import { ScheduleTabs } from "@/components/schedule/schedule-tabs";
import { COPY } from "@/lib/copy";
import { shiftMonth, thisMonthKST, todayKST } from "@/lib/format";
import { getSchedule } from "@/lib/hihigh";
import { getSiteConfig } from "@/lib/repo/config";
import type { ScheduleItem } from "@/lib/schemas/schedule";

export const metadata: Metadata = { title: "일정", description: "다가오는 하이하이 모임과 봉사 일정을 달력으로 확인해요." };

export default async function Schedule({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const [config, params] = await Promise.all([getSiteConfig(), searchParams]);
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(params.month ?? "") ? params.month! : thisMonthKST();
  const [year, monthNumber] = month.split("-").map(Number) as [number, number];
  const firstDay = new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  // 마지막 주의 남는 칸도 그려 격자가 끊기지 않게 한다
  const trailing = (7 - ((firstDay + days) % 7)) % 7;
  const today = todayKST();

  let items: ScheduleItem[] | null = null;
  try {
    items = (await getSchedule()).filter((s) => s.date.startsWith(month));
  } catch {
    items = null;
  }

  return (
    <main>
      <PageHeader eyebrow="CALENDAR" title="하이하이의 일정" description="다가오는 모임과 봉사 활동을 확인하고, 신청은 신청 사이트에서 해요." />
      <ScheduleTabs current="calendar" />
      <section className="container section compact">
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
                  <div className="calendar-cell" key={date} data-today={date === today || undefined} aria-current={date === today ? "date" : undefined}>
                    <strong>
                      {day}
                      {date === today && <span className="sr-only"> (오늘)</span>}
                    </strong>
                    {events.map((s) => (
                      <a key={s.id} href={config.apply_url} target="_blank" rel="noopener noreferrer" title={s.title}>
                        {s.title}
                      </a>
                    ))}
                  </div>
                );
              })}
              {Array.from({ length: trailing }, (_, i) => (
                <div className="calendar-cell blank" key={`tail-${i}`} />
              ))}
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
