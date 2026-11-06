import "server-only";
// Roadmap 탭 → 지난 기수 로드맵 (FN-P12a). 공개 · 600초 · 태그 roadmap.
// 시트 미연결이거나 Roadmap 탭이 아직 없으면 내장 예시(10 ~ 12기)를 보여 준다. 탭이 있으면 시트가 기준이다(비어 있으면 빈 배열).
import { cache } from "react";
import { TAGS } from "@/lib/cache";
import { isSheetsConfigured } from "@/lib/env";
import { readTabs } from "@/lib/google/sheets";
import { isMajorActivity, ROADMAP_TAB, RoadmapRowSchema, type RoadmapItem } from "@/lib/schemas/roadmap";
import { seedRoadmap } from "@/lib/seed-roadmap";

export const getRoadmap = cache(async (): Promise<RoadmapItem[]> => {
  if (!isSheetsConfigured()) return seedRoadmap;
  let tab;
  try {
    tab = (await readTabs([ROADMAP_TAB], { tags: [TAGS.roadmap] }))[ROADMAP_TAB];
  } catch (error) {
    console.warn("[repo:roadmap] tab read failed, using built-in roadmap", { error: error instanceof Error ? error.message : error });
    return seedRoadmap;
  }
  if (!tab || tab.header.length === 0) {
    console.warn("[repo:roadmap] Roadmap tab is missing, using built-in roadmap");
    return seedRoadmap;
  }
  const items: RoadmapItem[] = [];
  const seen = new Set<string>();
  for (const row of tab.rows) {
    const parsed = RoadmapRowSchema.safeParse(row.cells);
    if (!parsed.success) {
      console.warn("[repo:roadmap] invalid row", { row: row.rowNumber, id: row.cells["id"], issues: parsed.error.issues.map((i) => i.path.join(".")) });
      continue;
    }
    const r = parsed.data;
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    if (r.published === false) continue; // 공개 여부: FALSE면 우주 지도 · 목록에서 숨김
    items.push({
      id: r.id,
      term: r.term,
      start: r.start,
      end: r.end && r.end !== r.start ? r.end : null,
      title: r.title,
      kind: r.kind,
      major: r.major ?? isMajorActivity(r.kind, r.title),
      summary: r.summary || undefined,
      shortTitle: r.short_title || undefined,
      activityId: r.activity_id || undefined,
      offset: r.star_x !== null || r.star_y !== null ? { x: r.star_x ?? 0, y: r.star_y ?? 0 } : undefined,
    });
  }
  return items;
});
