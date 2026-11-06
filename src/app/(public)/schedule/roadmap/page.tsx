// SCR-P05 일정 · 로드맵 탭 (FN-P12, FN-P12a, 2026-11-07 리디자인): '하이하이의 1년' 요약 → 전체 활동 기록(리본 구 → 기수 타임라인 → 한 달).
// 기수 = 리본 하나 · 월 = 리본 위 구간 · 활동 = 정면 텍스트 지점. 데이터는 시트 Roadmap 탭(지난 · 미리 적어 둔 활동)과
// HI-HIGH 신청 사이트 일정(앞으로의 활동, 현재 기수 구역)을 그대로 쓴다. 새로 입력하는 곳은 만들지 않는다.
// Roadmap 행의 activity_id가 공개 활동 아카이브와 이어지면 대표 사진 · 아카이브 링크를 카드에 보여 준다.
import type { Metadata } from "next";
import { RibbonRoadmap, type RibbonItem } from "@/components/roadmap/ribbon-roadmap";
import { todayKST } from "@/lib/format";
import { getSchedule } from "@/lib/hihigh";
import { getAllPublishedActivities } from "@/lib/repo/activities";
import { getSiteConfig } from "@/lib/repo/config";
import { withCovers } from "@/lib/repo/images";
import { getRoadmap } from "@/lib/repo/roadmap";
import { isMajorActivity, type RoadmapKind } from "@/lib/schemas/roadmap";
import { shortTitles } from "@/lib/short-title";
import { semesterFlow } from "@/lib/semester";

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

  // 아카이브와 이어진 활동만 대표 사진을 찾는다
  const linkedIds = new Set(past.map((p) => p.activityId).filter((v): v is string => Boolean(v)));
  let archive = new Map<string, { coverFileId: string | null; excerpt: string }>();
  if (linkedIds.size > 0) {
    try {
      const linked = (await getAllPublishedActivities()).filter((a) => linkedIds.has(a.id));
      archive = new Map((await withCovers(linked)).map((a) => [a.id, { coverFileId: a.coverFileId, excerpt: a.excerpt }]));
    } catch (error) {
      console.warn("[roadmap] archive covers failed", { error: error instanceof Error ? error.message : error });
    }
  }

  const currentTerm = config.current_term || Math.max(0, ...past.map((p) => p.term));
  const stars: RibbonItem[] = past.map((p) => {
    const linked = p.activityId ? archive.get(p.activityId) : undefined;
    return {
      id: p.id,
      term: p.term,
      start: p.start,
      end: p.end,
      title: p.title,
      kind: p.kind,
      major: p.major ?? isMajorActivity(p.kind, p.title),
      status: (p.end ?? p.start) < today ? "past" : "upcoming",
      summary: p.summary ?? "",
      short: p.shortTitle ?? "",
      photoId: linked?.coverFileId ?? null,
      archiveHref: linked ? `/activities/${p.activityId}` : null,
    };
  });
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
        summary: s.place ? `장소 · ${s.place}` : "",
        short: "",
        photoId: null,
        archiveHref: null,
        applyHref: config.apply_url || null,
      });
    }
  }

  // 별자리용 짧은 이름: 같은 기수 · 같은 달끼리 겹치지 않게(시트 short_title이 있으면 그대로)
  const groups = new Map<string, RibbonItem[]>();
  for (const s of stars) groups.set(`${s.term}:${s.start.slice(0, 7)}`, [...(groups.get(`${s.term}:${s.start.slice(0, 7)}`) ?? []), s]);
  for (const group of groups.values()) {
    const names = shortTitles(group.map((s) => ({ id: s.id, title: s.title, fixed: s.short || undefined })));
    for (const s of group) s.short = names.get(s.id) ?? s.title;
  }
  // 요약은 학기마다 종강총회까지 끝난 기수(지난 기록)만으로
  const semesters = semesterFlow(past);
  return (
    <main>
      <RibbonRoadmap items={stars} semesters={semesters} scheduleFailed={upcoming === null} />
    </main>
  );
}
