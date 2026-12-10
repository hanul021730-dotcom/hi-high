// SCR-P05 일정 · 로드맵 탭 (FN-P12, FN-P12a, 2026-11-10): 전체 활동 기록(기수 탭 · 월별 세로 목록).
// 데이터는 시트 Roadmap 탭(지난 · 미리 적어 둔 활동)과 HI-HIGH 신청 사이트 일정(앞으로의 활동, 현재 기수)을 그대로 쓴다.
// Roadmap 행의 activity_id가 공개 활동 아카이브와 이어질 때만 '자세히 보기' 링크를 준다(사진은 쓰지 않음).
// 2026-11-10: 신청 사이트 활동은 앞으로의 것만이 아니라 **현재 기수 시작일 이후 전부**(지난 것 포함) 넣는다 — 12기 활동이 신청 사이트에서 계속 채워지게.
//   숨김 활동까지 읽는 것은 lib/hihigh.ts(BL-53). 현재 기수 시작일 = Roadmap 탭에서 그 기수의 가장 이른 날짜(없으면 신청 사이트 활동 전부).
import type { Metadata } from "next";
import { PageHeader } from "@/components/common";
import { RoadmapRecords, type RecordItem } from "@/components/roadmap/records";
import { ScheduleTabs } from "@/components/schedule/schedule-tabs";
import { todayKST } from "@/lib/format";
import { getSchedule } from "@/lib/hihigh";
import { getAllPublishedActivities } from "@/lib/repo/activities";
import { getSiteConfig } from "@/lib/repo/config";
import { getRoadmap } from "@/lib/repo/roadmap";
import { isMajorActivity, type RoadmapKind } from "@/lib/schemas/roadmap";

export const metadata: Metadata = { title: "로드맵" };

// 같은 활동인지 비교할 때는 글자 · 숫자만 본다 — 신청 사이트 제목에는 이모지가 붙고(🥘🍻광장시장 털기 버킷🛒🍤) 시트에는 없다
const norm = (s: string) => s.normalize("NFKC").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();

export default async function ScheduleRoadmap() {
  const today = todayKST();
  const [config, past] = await Promise.all([getSiteConfig(), getRoadmap()]);
  let fromApply: Awaited<ReturnType<typeof getSchedule>> | null = null;
  try {
    fromApply = await getSchedule();
  } catch {
    fromApply = null; // 신청 사이트를 못 읽어도 지난 기록은 보인다
  }

  // 아카이브와 실제로 이어진 활동만 링크
  const linkedIds = new Set(past.map((p) => p.activityId).filter((v): v is string => Boolean(v)));
  let published = new Set<string>();
  if (linkedIds.size > 0) {
    try {
      published = new Set((await getAllPublishedActivities()).filter((a) => linkedIds.has(a.id)).map((a) => a.id));
    } catch (error) {
      console.warn("[roadmap] archive links failed", { error: error instanceof Error ? error.message : error });
    }
  }

  const currentTerm = config.current_term || Math.max(0, ...past.map((p) => p.term));
  const items: RecordItem[] = past.map((p) => ({
    id: p.id,
    term: p.term,
    start: p.start,
    end: p.end,
    title: p.title,
    kind: p.kind,
    major: p.major ?? isMajorActivity(p.kind, p.title),
    status: (p.end ?? p.start) < today ? "past" : "upcoming",
    summary: p.summary ?? "",
    archiveHref: p.activityId && published.has(p.activityId) ? `/activities/${p.activityId}` : null,
    applyHref: null,
  }));
  // 신청 사이트 일정: 활동에 기수가 적혀 있으면(12기 사본 · 새 신청 사이트) 그 기수 탭에 넣는다 → 13기 활동이 생기면 13기 탭이 저절로 생긴다.
  // 기수가 없는 활동만 예전처럼 현재 기수 시작일 이후 것을 현재 기수에 넣는다. Roadmap에 같은 날 같은 이름이 이미 있으면 하나로
  if (fromApply && (currentTerm > 0 || fromApply.some((s) => s.term !== undefined))) {
    const termStart = past.filter((p) => p.term === currentTerm).reduce<string | null>((min, p) => (min === null || p.start < min ? p.start : min), null);
    const known = new Map(items.map((s) => [`${s.start}|${norm(s.title)}`, s]));
    for (const s of fromApply) {
      const term = s.term ?? currentTerm;
      if (term <= 0) continue;
      if (s.term === undefined && termStart && s.date < termStart) continue;
      // 신청 링크는 앞으로의 공개 활동만(숨김 활동은 신청 사이트에 아직 안 보임)
      const applyHref = s.date >= today && !("unlisted" in s && s.unlisted) ? config.apply_url || null : null;
      // Roadmap 탭에 이미 적어 둔 활동이면 줄은 하나로 두고 신청 링크만 붙인다(2026-11-16: 시트에 미리 적은 활동은 링크가 안 뜨던 문제)
      const same = known.get(`${s.date}|${norm(s.title)}`);
      if (same) {
        if (applyHref && !same.applyHref) same.applyHref = applyHref;
        continue;
      }
      const kind: RoadmapKind = s.kind === "봉사" ? "봉사" : s.kind === "버킷" ? "버킷" : "기타";
      items.push({
        id: `S-${s.id}`,
        term,
        start: s.date,
        end: null,
        title: s.title,
        kind,
        major: isMajorActivity(kind, s.title),
        status: s.date < today ? "past" : "upcoming",
        summary: s.place ? `장소 · ${s.place}` : "",
        archiveHref: null,
        applyHref,
      });
    }
  }

  return (
    <main>
      <PageHeader eyebrow="Roadmap" title="하이하이 로드맵" description="기수마다 해 온 활동을 달별로 볼 수 있어요." />
      <ScheduleTabs current="roadmap" />
      <RoadmapRecords items={items} defaultTerm={currentTerm} scheduleFailed={fromApply === null} />
    </main>
  );
}
