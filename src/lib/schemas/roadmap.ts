// Roadmap 탭 → 지난 기수 로드맵 (SCR-P05, FN-P12a, 데이터정의서 2.13). 날짜는 문자열(YYYY-MM-DD)로만 다룬다.
import { z } from "zod";
import { parseDate } from "../format";
import { sheetDate, sheetInt, sheetText } from "./common";

export const ROADMAP_TAB = "Roadmap";
export const ROADMAP_KINDS = ["모집", "면접", "OT", "부서", "봉사", "버킷", "행사", "이벤트", "기타"] as const;
export type RoadmapKind = (typeof ROADMAP_KINDS)[number];

export const RoadmapRowSchema = z.object({
  id: sheetText.pipe(z.string().min(1)),
  term: sheetInt.pipe(z.number().int().min(1).max(999)),
  start: sheetDate,
  end: z.preprocess((v) => (typeof v === "string" && v.trim() !== "" ? v : undefined), sheetDate.optional()),
  title: sheetText.pipe(z.string().min(1).max(80)),
  kind: z.enum(ROADMAP_KINDS).catch("기타"),
});

export type RoadmapItem = { id: string; term: number; start: string; end: string | null; title: string; kind: RoadmapKind };

/** "2025-07-15" ~ "2025-08-07" → "7/15 ~ 8/7", 하루면 "9/4", 같은 달이면 "9/27 ~ 28". */
export function formatRoadmapRange(start: string, end: string | null): string {
  const s = parseDate(start);
  if (!s) return start;
  const first = `${s.m}/${s.d}`;
  const e = end ? parseDate(end) : null;
  if (!e || (e.m === s.m && e.d === s.d)) return first;
  return e.m === s.m ? `${first} ~ ${e.d}` : `${first} ~ ${e.m}/${e.d}`;
}

const byDate = (a: RoadmapItem, b: RoadmapItem) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id);

export type RoadmapTerm = { term: number; months: { month: string; items: RoadmapItem[] }[]; count: number; from: string; to: string };

/** 기수별(최근 기수 먼저) → 달별 → 날짜순. 시작 달 기준으로 묶는다. */
export function groupRoadmapByTerm(all: readonly RoadmapItem[]): RoadmapTerm[] {
  const terms = new Map<number, RoadmapItem[]>();
  for (const item of all) terms.set(item.term, [...(terms.get(item.term) ?? []), item]);
  return [...terms.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([term, list]) => {
      const sorted = [...list].sort(byDate);
      const months = new Map<string, RoadmapItem[]>();
      for (const item of sorted) {
        const key = item.start.slice(0, 7);
        months.set(key, [...(months.get(key) ?? []), item]);
      }
      return {
        term,
        months: [...months.entries()].map(([month, items]) => ({ month, items })),
        count: sorted.length,
        from: sorted[0]?.start ?? "",
        to: sorted.reduce((max, i) => ((i.end ?? i.start) > max ? (i.end ?? i.start) : max), ""),
      };
    });
}

const ROUTINE: readonly RoadmapKind[] = ["봉사", "버킷"];

export type MonthComparison = { month: number; terms: { term: number; key: RoadmapItem[]; volunteer: number; bucket: number }[] };

/**
 * 같은 달에 기수마다 무엇을 했는지(다음 운영진이 "이 시기에 뭘 해야 하지?"를 볼 때).
 * 모집 · 면접 · OT · 부서 · 행사 · 이벤트는 항목으로, 봉사 · 버킷은 개수로만 보여 준다. 일정이 있는 달만, 1월부터.
 */
export function compareByMonth(all: readonly RoadmapItem[]): MonthComparison[] {
  const out: MonthComparison[] = [];
  for (let month = 1; month <= 12; month++) {
    const inMonth = all.filter((i) => parseDate(i.start)?.m === month);
    if (inMonth.length === 0) continue;
    const termNumbers = [...new Set(inMonth.map((i) => i.term))].sort((a, b) => b - a);
    out.push({
      month,
      terms: termNumbers.map((term) => {
        const items = inMonth.filter((i) => i.term === term).sort(byDate);
        return {
          term,
          key: items.filter((i) => !ROUTINE.includes(i.kind)),
          volunteer: items.filter((i) => i.kind === "봉사").length,
          bucket: items.filter((i) => i.kind === "버킷").length,
        };
      }),
    });
  }
  return out;
}
