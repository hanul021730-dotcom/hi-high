// SCR-P05 로드맵 우주 지도 배치(FN-P12a): 겹치지 않음 · 새 활동이 생겨도 기존 별 제자리 · 위치 보정
import { describe, expect, it } from "vitest";
import { seedRoadmap } from "./seed-roadmap";
import { buildStarMap, MAP, type StarInput } from "./star-map";

const toInput = (list = seedRoadmap): StarInput[] =>
  list.map((r) => ({ id: r.id, term: r.term, start: r.start, end: r.end, title: r.title, kind: r.kind, major: r.kind === "행사", status: "past" }));

describe("buildStarMap", () => {
  it("모든 활동이 별 하나씩, 기수마다 구역 하나", () => {
    const map = buildStarMap(toInput());
    expect(map.stars).toHaveLength(seedRoadmap.length);
    expect(map.zones.map((z) => z.term)).toEqual([...new Set(seedRoadmap.map((r) => r.term))].sort((a, b) => a - b));
  });

  it("별끼리 최소 간격보다 가깝지 않다", () => {
    const { stars } = buildStarMap(toInput());
    for (let i = 0; i < stars.length; i++) {
      for (let j = i + 1; j < stars.length; j++) {
        const d = Math.hypot(stars[i]!.x - stars[j]!.x, stars[i]!.y - stars[j]!.y);
        expect(d).toBeGreaterThan(MAP.minGap - 1);
      }
    }
  });

  it("별은 자기 달 칸 안에 있다(월별로 읽히게)", () => {
    const map = buildStarMap(toInput());
    for (const s of map.stars) {
      const c = map.clusters.find((k) => k.key === s.cluster)!;
      expect(Math.abs(s.x - c.x)).toBeLessThanOrEqual(MAP.monthWidth / 2);
    }
  });

  it("새 활동을 더해도 기존 별 위치는 그대로", () => {
    const before = buildStarMap(toInput());
    const last = seedRoadmap[seedRoadmap.length - 1]!;
    const added = [...toInput(), { id: "R-999", term: last.term, start: last.start, end: null, title: "새 봉사", kind: "봉사", major: false, status: "upcoming" as const }];
    const after = buildStarMap(added);
    for (const s of before.stars) {
      const same = after.stars.find((t) => t.id === s.id)!;
      expect(same.x).toBeCloseTo(s.x, 6);
      expect(same.y).toBeCloseTo(s.y, 6);
    }
    expect(after.stars).toHaveLength(before.stars.length + 1);
  });

  it("같은 입력이면 늘 같은 자리(새로고침해도 뒤섞이지 않음)", () => {
    const a = buildStarMap(toInput());
    const b = buildStarMap([...toInput()].reverse());
    expect(b.stars.map((s) => [s.id, Math.round(s.x), Math.round(s.y)])).toEqual(a.stars.map((s) => [s.id, Math.round(s.x), Math.round(s.y)]));
  });

  it("위치 보정(offset)을 더한다", () => {
    const base = buildStarMap(toInput()).stars.find((s) => s.id === "R-001")!;
    const input = toInput().map((s) => (s.id === "R-001" ? { ...s, offset: { x: 40, y: -20 } } : s));
    const moved = buildStarMap(input).stars.find((s) => s.id === "R-001")!;
    expect(moved.x).not.toBe(base.x);
  });

  it("빈 입력이면 빈 지도", () => {
    expect(buildStarMap([]).stars).toEqual([]);
  });
});
