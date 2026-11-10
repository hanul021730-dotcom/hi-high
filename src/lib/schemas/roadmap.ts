// Roadmap 탭 → 지난 기수 로드맵 (SCR-P05, FN-P12a, 데이터정의서 2.13). 날짜는 문자열(YYYY-MM-DD)로만 다룬다.
import { z } from "zod";
import { parseDate } from "../format";
import { sheetDate, sheetInt, sheetText } from "./common";

export const ROADMAP_TAB = "Roadmap";
export const ROADMAP_KINDS = ["모집", "면접", "OT", "부서", "봉사", "버킷", "행사", "이벤트", "기타"] as const;
export type RoadmapKind = (typeof ROADMAP_KINDS)[number];

/** 빈칸이면 null, "TRUE"/"FALSE"면 boolean (열이 없거나 비어 있으면 기본값을 쓰려고) */
const optionalBool = z.preprocess((v) => (typeof v === "string" && v.trim() !== "" ? v.trim().toUpperCase() === "TRUE" : null), z.boolean().nullable());
/** 빈칸이면 null, 숫자면 숫자(위치 보정) */
const optionalNumber = z.preprocess((v) => {
  if (typeof v !== "string" || v.trim() === "") return null;
  const n = Number(v.replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : null;
}, z.number().min(-2000).max(2000).nullable());

export const RoadmapRowSchema = z.object({
  id: sheetText.pipe(z.string().min(1)),
  term: sheetInt.pipe(z.number().int().min(1).max(999)),
  start: sheetDate,
  end: z.preprocess((v) => (typeof v === "string" && v.trim() !== "" ? v : undefined), sheetDate.optional()),
  title: sheetText.pipe(z.string().min(1).max(80)),
  kind: z.enum(ROADMAP_KINDS).catch("기타"),
  // 우주 지도(2026-11-06)용 선택 열. 열이 없거나 비어 있어도 된다.
  major: optionalBool.catch(null), // 주요 행사(큰 별). 비우면 분류로 정함(모집 · OT · 행사 · 이벤트)
  published: optionalBool.catch(null), // FALSE면 숨김. 비우면 공개
  summary: sheetText.pipe(z.string().max(200)).catch(""), // 별 카드의 짧은 설명
  short_title: sheetText.pipe(z.string().max(20)).catch(""), // 별자리에 쓰는 짧은 이름. 비우면 자동으로 줄임(lib/short-title.ts)
  activity_id: sheetText.catch(""), // 활동 아카이브(Activities) id. 있으면 대표 사진 · 아카이브 링크
  star_x: optionalNumber.catch(null), // 위치 보정(지도 단위, 오른쪽 +)
  star_y: optionalNumber.catch(null), // 위치 보정(아래쪽 +)
});

export type RoadmapItem = {
  id: string;
  term: number;
  start: string;
  end: string | null;
  title: string;
  kind: RoadmapKind;
  /** 주요 행사(큰 별). 시트에서 비우면 분류로 정해진다(isMajorKind) */
  major?: boolean;
  summary?: string;
  /** 별자리용 짧은 이름(시트에서 직접 정했을 때). 원래 이름(title)은 카드 · 목록에 그대로 쓴다 */
  shortTitle?: string;
  activityId?: string;
  /** 관리자 위치 보정(지도 단위). 없으면 자동 배치 */
  offset?: { x: number; y: number };
};

const MAJOR_KINDS: readonly RoadmapKind[] = ["모집", "OT", "행사", "이벤트"];
/** 시트 major 칸이 비었을 때: 모집 · OT · 행사 · 이벤트는 주요 행사 */
export const isMajorKind = (kind: RoadmapKind) => MAJOR_KINDS.includes(kind);
/** 이름으로도 주요 행사를 알아본다(분류가 달라도: "부서부원 모집"은 부서, "친목조 이벤트 시작"은 이벤트). OT · MT는 낱말 그대로일 때만 */
const MAJOR_TITLE = /(^|[\s·(])(OT|MT)($|[\s·)])|종강총회|모집|일일호프|친목조/;
export const isMajorTitle = (title: string) => MAJOR_TITLE.test(title);
/** 시트 major 칸이 비었을 때 주요 행사인지: 분류(모집 · OT · 행사 · 이벤트) 또는 이름(OT · MT · 종강총회 · 모집 · 일일호프 · 친목조) */
export const isMajorActivity = (kind: RoadmapKind, title: string) => isMajorKind(kind) || isMajorTitle(title);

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
