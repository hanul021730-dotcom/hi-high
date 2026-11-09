// SCR-P05 로드맵 요약 '하이하이의 1년'(FN-P12a): 학기별 주요 흐름. 날짜가 아니라 "무엇이 어떤 순서로, 대략 몇 월쯤"만 보여 준다.
// 기준 기수: 1학기 · 2학기마다 종강총회까지 끝난 가장 최근 기수(없으면 활동이 가장 많은 기수). 지금 데이터에서는 1학기 11기 · 2학기 10기.
// 봉사 · 버킷은 기준 기수의 실제 기록이 있는 달만 표시한다(매주 · 매달 진행한다고 단정하지 않는다).
import type { RoadmapKind } from "./schemas/roadmap";

export type SemesterItem = { id: string; term: number; start: string; title: string; kind: RoadmapKind };
export type FlowKey = "ot" | "dept" | "mt" | "hof" | "group" | "closing";
export type FlowEvent = { key: FlowKey; id: string; label: string; start: string; /** 학기 축 위 위치(달 단위, 예: 3.5 = 3월 중순) */ at: number; month: number };
export type FlowActivity = { id: string; start: string; title: string; kind: RoadmapKind; at: number; month: number };
export type Semester = {
  half: 1 | 2;
  term: number;
  /** 축에 그릴 달(첫 달 ~ 끝 달) */
  months: number[];
  events: FlowEvent[];
  /** 기록이 있는 달 */
  service: number[];
  bucket: number[];
  /** 학기 축 안의 봉사 · 버킷(날짜순) */
  activities: FlowActivity[];
  /** 기준 기수의 연도(첫 활동) */
  year: string;
};

const FLOW: { key: FlowKey; label: string; test: RegExp }[] = [
  { key: "ot", label: "OT", test: /(^|[\s·(])OT($|[\s·)])/ },
  { key: "dept", label: "부서부원 모집", test: /부서부원\s*(모집|지원)/ },
  { key: "mt", label: "MT", test: /(^|[\s·(])MT($|[\s·)])/ },
  { key: "group", label: "친목조", test: /친목조/ },
  { key: "hof", label: "일일호프", test: /일일호프/ },
  { key: "closing", label: "종강총회", test: /종강총회/ },
];

const monthOf = (d: string) => Number(d.slice(5, 7));
const dayOf = (d: string) => Number(d.slice(8, 10));
/** 1 ~ 7월에 시작하는 활동이 많으면 1학기 기수 */
function halfOf(items: SemesterItem[]): 1 | 2 {
  const spring = items.filter((i) => monthOf(i.start) <= 7).length;
  return spring * 2 >= items.length ? 1 : 2;
}

export function semesterFlow(all: readonly SemesterItem[]): Semester[] {
  const byTerm = new Map<number, SemesterItem[]>();
  for (const it of all) byTerm.set(it.term, [...(byTerm.get(it.term) ?? []), it]);
  const out: Semester[] = [];
  for (const half of [1, 2] as const) {
    const terms = [...byTerm.entries()].filter(([, items]) => halfOf(items) === half);
    if (terms.length === 0) continue;
    const done = terms.filter(([, items]) => items.some((i) => /종강총회/.test(i.title))).sort((a, b) => b[0] - a[0]);
    const [term, items] = done[0] ?? [...terms].sort((a, b) => b[1].length - a[1].length || b[0] - a[0])[0]!;
    const events: FlowEvent[] = [];
    for (const f of FLOW) {
      const hit = items.filter((i) => f.test.test(i.title)).sort((a, b) => a.start.localeCompare(b.start))[0];
      if (hit) events.push({ key: f.key, id: hit.id, label: f.label, start: hit.start, month: monthOf(hit.start), at: monthOf(hit.start) + (dayOf(hit.start) - 1) / 31 });
    }
    events.sort((a, b) => a.at - b.at);
    // 학기 축: OT가 있는 달부터 종강총회 달까지(없으면 기록이 있는 범위). 모집 · 면접은 학기 전 일이라 뺀다
    const first = events[0]?.month ?? Math.min(...items.map((i) => monthOf(i.start)));
    const last = Math.max(events.at(-1)?.month ?? 0, ...items.filter((i) => i.kind === "봉사" || i.kind === "버킷").map((i) => monthOf(i.start)));
    const span = (m: number) => m >= first && m <= last;
    const monthsWith = (kind: RoadmapKind) => [...new Set(items.filter((i) => i.kind === kind).map((i) => monthOf(i.start)))].filter(span).sort((a, b) => a - b);
    const months: number[] = [];
    for (let m = first; m <= last; m++) months.push(m);
    const activities = items
      .filter((i) => (i.kind === "봉사" || i.kind === "버킷") && span(monthOf(i.start)))
      .sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id))
      .map((i) => ({ id: i.id, start: i.start, title: i.title, kind: i.kind, month: monthOf(i.start), at: monthOf(i.start) + (dayOf(i.start) - 1) / 31 }));
    const year = [...items].sort((a, b) => a.start.localeCompare(b.start))[0]?.start.slice(0, 4) ?? "";
    out.push({ half, term, months, events, service: monthsWith("봉사"), bucket: monthsWith("버킷"), activities, year });
  }
  return out;
}
