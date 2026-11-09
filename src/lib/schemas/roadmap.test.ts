import { describe, expect, it } from "vitest";
import { seedRoadmap } from "../seed-roadmap";
import { compareByMonth, formatRoadmapRange, groupRoadmapByTerm, isMajorActivity, RoadmapRowSchema, type RoadmapItem } from "./roadmap";

const item = (id: string, term: number, start: string, end: string | null, title: string, kind: RoadmapItem["kind"]): RoadmapItem => ({ id, term, start, end, title, kind });

describe("RoadmapRowSchema", () => {
  const row = { id: "R-001", term: "10", start: "2025-07-15", end: "2025-08-07", title: "모집", kind: "모집" };
  it("정상 행을 읽는다", () => {
    expect(RoadmapRowSchema.parse(row)).toMatchObject({ term: 10, start: "2025-07-15", end: "2025-08-07", kind: "모집" });
  });
  it("끝일이 비면 undefined, 모르는 종류는 기타", () => {
    const r = RoadmapRowSchema.parse({ ...row, end: "", kind: "???" });
    expect(r.end).toBeUndefined();
    expect(r.kind).toBe("기타");
  });
  it("시트가 날짜로 바꾼 값(2025. 7. 15)도 읽는다", () => {
    expect(RoadmapRowSchema.parse({ ...row, start: "2025. 7. 15" }).start).toBe("2025-07-15");
  });
  it("기수나 제목이 없으면 거절", () => {
    expect(RoadmapRowSchema.safeParse({ ...row, term: "" }).success).toBe(false);
    expect(RoadmapRowSchema.safeParse({ ...row, title: "" }).success).toBe(false);
  });
});

describe("formatRoadmapRange", () => {
  it("하루 · 같은 달 · 다른 달", () => {
    expect(formatRoadmapRange("2025-09-04", null)).toBe("9/4");
    expect(formatRoadmapRange("2025-09-27", "2025-09-28")).toBe("9/27 ~ 28");
    expect(formatRoadmapRange("2025-07-15", "2025-08-07")).toBe("7/15 ~ 8/7");
  });
});

describe("groupRoadmapByTerm · compareByMonth", () => {
  const items = [item("R-2", 11, "2026-02-14", null, "OT", "OT"), item("R-1", 10, "2025-08-23", null, "OT", "OT"), item("R-3", 10, "2025-09-04", null, "마라톤 봉사", "봉사"), item("R-4", 10, "2025-08-09", "2025-08-10", "면접", "면접")];
  it("최근 기수가 먼저, 달별 날짜순", () => {
    const g = groupRoadmapByTerm(items);
    expect(g.map((t) => t.term)).toEqual([11, 10]);
    expect(g[1]?.months.map((m) => m.month)).toEqual(["2025-08", "2025-09"]);
    expect(g[1]?.months[0]?.items.map((i) => i.title)).toEqual(["면접", "OT"]);
    expect(g[1]?.to).toBe("2025-09-04");
  });
  it("같은 달을 기수별로 비교하고 봉사 · 버킷은 횟수로", () => {
    const c = compareByMonth(items);
    expect(c.map((m) => m.month)).toEqual([2, 8, 9]);
    expect(c[2]?.terms[0]).toMatchObject({ term: 10, volunteer: 1, bucket: 0, key: [] });
  });
});

describe("seedRoadmap (10 ~ 12기)", () => {
  it("80줄, 기수별 36 · 39 · 5건, 날짜 순서가 맞다", () => {
    expect(seedRoadmap).toHaveLength(80);
    expect([10, 11, 12].map((t) => seedRoadmap.filter((i) => i.term === t).length)).toEqual([36, 39, 5]);
    expect(seedRoadmap.every((i) => !i.end || i.end >= i.start)).toBe(true);
    expect(new Set(seedRoadmap.map((i) => i.id)).size).toBe(80);
  });
});

describe("isMajorActivity", () => {
  it("분류가 달라도 이름으로 주요 행사를 알아본다", () => {
    expect(isMajorActivity("부서", "부서부원 모집")).toBe(true);
    expect(isMajorActivity("이벤트", "친목조 이벤트 시작")).toBe(true);
    expect(isMajorActivity("행사", "MT")).toBe(true);
    expect(isMajorActivity("기타", "2학기 OT")).toBe(true);
    expect(isMajorActivity("기타", "종강총회")).toBe(true);
    expect(isMajorActivity("행사", "일일호프")).toBe(true);
  });
  it("일반 활동은 주요 행사가 아니다(OT · MT는 낱말 그대로일 때만)", () => {
    expect(isMajorActivity("봉사", "굿네이버스 마라톤 보조 봉사")).toBe(false);
    expect(isMajorActivity("버킷", "MTB 자전거 버킷")).toBe(false);
  });
});
