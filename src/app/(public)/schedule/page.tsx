// SCR-P06 일정 · 캘린더 탭 (FN-P12): HI-HIGH 신청 사이트 일정을 달력으로. 실패하면 영역에서 안내.
// D-06(2026-11-16): 달력은 넓은 칸(components/schedule/month-calendar.tsx), 아래 "이달의 활동" 목록은 없앰 —
//   시간 · 장소 · 모집 상태 · 신청 링크는 날짜를 누르면 뜨는 말풍선에 있다.
// 로드맵은 별도 탭(/schedule/roadmap). 상단 메뉴 "일정 ▾"의 로드맵 · 캘린더가 각각 이어진다.
import type { Metadata } from "next";
import { ErrorNotice, PageHeader } from "@/components/common";
import { MonthCalendar } from "@/components/schedule/month-calendar";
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
  const today = todayKST();

  let items: ScheduleItem[] | null = null;
  try {
    items = (await getSchedule()).filter((s) => s.date.startsWith(month));
  } catch {
    items = null;
  }

  return (
    <main>
      <PageHeader eyebrow="Calendar" title="하이하이의 일정" description="다가오는 모임과 봉사 활동을 확인하고, 신청은 신청 사이트에서 해요." />
      <ScheduleTabs current="calendar" />
      <section className="container section compact">
        {items === null && <ErrorNotice title={COPY.scheduleFailed} description={COPY.scheduleFailedHint} href={config.apply_url} linkLabel="신청 사이트에서 보기" />}
        {/* 일정을 못 불러와도 달력 틀과 달 넘기기는 보인다 */}
        <MonthCalendar key={month} month={month} today={today} items={items ?? []} failed={items === null} applyUrl={config.apply_url} prevHref={`/schedule?month=${shiftMonth(month, -1)}`} nextHref={`/schedule?month=${shiftMonth(month, 1)}`} />
      </section>
    </main>
  );
}
