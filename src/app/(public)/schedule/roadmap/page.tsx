// SCR-P05 일정 · 로드맵 탭 (FN-P12, FN-P12a): HI-HIGH 신청 사이트 일정을 오늘부터 앞으로 6개월, 일정이 있는 달만 차례로. 실패하면 영역에서 안내.
// 그 아래에 지난 기수(10기~) 로드맵을 기수별 · 시기별로 보여 준다(시트 Roadmap 탭).
import type { Metadata } from "next";
import { EmptyState, ErrorNotice, PageHeader } from "@/components/common";
import { PastRoadmap } from "@/components/schedule/past-roadmap";
import { ScheduleTabs } from "@/components/schedule/schedule-tabs";
import { COPY } from "@/lib/copy";
import { formatMonth, formatShortDate, shiftMonth, thisMonthKST, todayKST } from "@/lib/format";
import { getSchedule } from "@/lib/hihigh";
import { getSiteConfig } from "@/lib/repo/config";
import { getRoadmap } from "@/lib/repo/roadmap";
import type { ScheduleItem } from "@/lib/schemas/schedule";

export const metadata: Metadata = { title: "로드맵" };

export default async function ScheduleRoadmap() {
  const [config, past] = await Promise.all([getSiteConfig(), getRoadmap()]);
  let all: ScheduleItem[] | null = null;
  try {
    all = await getSchedule();
  } catch {
    all = null;
  }
  const today = todayKST();
  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(thisMonthKST(), i));
  const roadmap = all
    ? months.map((m) => ({ month: m, items: all.filter((s) => s.date.startsWith(m) && s.date >= today).sort((a, b) => a.date.localeCompare(b.date)) })).filter((g) => g.items.length > 0)
    : null;

  return (
    <main>
      <PageHeader eyebrow="ROADMAP" title="하이하이의 일정" description="앞으로 6개월의 흐름과, 지난 기수가 어떻게 보냈는지 달별로 볼 수 있어요." />
      <ScheduleTabs current="roadmap" />
      <section className="container section compact" aria-labelledby="roadmap-title">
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
      {past.length > 0 && <PastRoadmap items={past} />}
    </main>
  );
}
