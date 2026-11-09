// SCR-P05 일정 · 로드맵 탭 (FN-P12, FN-P12a): 기수별 연혁(2026-11-09). 기수마다 선 하나, 날짜 자리에 별빛.
// 데이터는 시트 Roadmap 탭(지난 · 미리 적어 둔 활동)과 HI-HIGH 신청 사이트 일정(앞으로의 활동, 현재 기수)을 그대로 쓴다.
import type { Metadata } from "next";
import { PageHeader } from "@/components/common";
import { RoadmapHistory, type HistoryItem } from "@/components/roadmap/history";
import { ScheduleTabs } from "@/components/schedule/schedule-tabs";
import { todayKST } from "@/lib/format";
import { getSchedule } from "@/lib/hihigh";
import { getSiteConfig } from "@/lib/repo/config";
import { getRoadmap } from "@/lib/repo/roadmap";
import { isMajorActivity, type RoadmapKind } from "@/lib/schemas/roadmap";
import { shortTitles } from "@/lib/short-title";

export const metadata: Metadata = { title: "로드맵" };

const norm = (s: string) => s.replace(/\s+/g, "").toLowerCase();

export default async function ScheduleRoadmap() {
  const today = todayKST();
  const [config, past] = await Promise.all([getSiteConfig(), getRoadmap()]);
  let upcoming: Awaited<ReturnType<typeof getSchedule>> | null = null;
  try {
    upcoming = (await getSchedule()).filter((s) => s.date >= today);
  } catch {
    upcoming = null; // 신청 사이트를 못 읽어도 지난 기록 우주는 보인다
  }

  const currentTerm = config.current_term || Math.max(0, ...past.map((p) => p.term));
  const stars: HistoryItem[] = past.map((p) => ({
    id: p.id,
    term: p.term,
    start: p.start,
    end: p.end,
    title: p.title,
    kind: p.kind,
    major: p.major ?? isMajorActivity(p.kind, p.title),
    status: (p.end ?? p.start) < today ? "past" : "upcoming",
    short: p.shortTitle ?? "",
  }));
  // 신청 사이트 일정: Roadmap에 같은 날 같은 이름이 이미 있으면 하나로
  if (upcoming && currentTerm > 0) {
    const known = new Set(stars.map((s) => `${s.start}|${norm(s.title)}`));
    for (const s of upcoming) {
      if (known.has(`${s.date}|${norm(s.title)}`)) continue;
      const kind: RoadmapKind = s.kind === "봉사" ? "봉사" : s.kind === "버킷" ? "버킷" : "기타";
      stars.push({
        id: `S-${s.id}`,
        term: currentTerm,
        start: s.date,
        end: null,
        title: s.title,
        kind,
        major: isMajorActivity(kind, s.title),
        status: "upcoming",
        short: "",
      });
    }
  }

  // 주요 행사 이름표용 짧은 이름: 같은 기수 · 같은 달끼리 겹치지 않게(시트 short_title이 있으면 그대로)
  const groups = new Map<string, HistoryItem[]>();
  for (const s of stars) groups.set(`${s.term}:${s.start.slice(0, 7)}`, [...(groups.get(`${s.term}:${s.start.slice(0, 7)}`) ?? []), s]);
  for (const group of groups.values()) {
    const names = shortTitles(group.map((s) => ({ id: s.id, title: s.title, fixed: s.short || undefined })));
    for (const s of group) s.short = names.get(s.id) ?? s.title;
  }
  return (
    <main>
      <PageHeader eyebrow="HISTORY" title="하이하이 연혁" description="기수마다 한 해 동안 어떤 활동을 했는지 별빛으로 이어 봤어요." />
      <ScheduleTabs current="roadmap" />
      <RoadmapHistory items={stars} scheduleFailed={upcoming === null} />
    </main>
  );
}
