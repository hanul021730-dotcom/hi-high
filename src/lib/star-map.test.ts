// SCR-P05 로드맵 우주 지도 배치(FN-P12a): 겹치지 않음 · 새 활동이 생겨도 기존 별 제자리 · 위치 보정 · 바둑판 배치
import { describe, expect, it } from "vitest";
import { seedRoadmap } from "./seed-roadmap";
import { bestCols, buildStarMap, layoutGrid, MAP, point3d, tierOf, type StarInput } from "./star-map";

const toInput = (list = seedRoadmap): StarInput[] =>
  list.map((r) => ({ id: r.id, term: r.term, start: r.start, end: r.end, title: r.title, kind: r.kind, major: r.kind === "행사", status: "past" }));

describe("buildStarMap", () => {
  it("모든 활동이 별 하나씩, 기수마다 줄 하나", () => {
    const map = buildStarMap(toInput());
    expect(map.stars).toHaveLength(seedRoadmap.length);
    expect(map.terms.map((t) => t.term)).toEqual([...new Set(seedRoadmap.map((r) => r.term))].sort((a, b) => a - b));
  });

  it("같은 달 별끼리 최소 간격보다 가깝지 않고, 칸을 넘지 않는다", () => {
    const { stars } = buildStarMap(toInput());
    for (let i = 0; i < stars.length; i++) {
      expect(Math.abs(stars[i]!.lx)).toBeLessThanOrEqual(MAP.cellW / 2);
      expect(Math.abs(stars[i]!.ly)).toBeLessThanOrEqual(MAP.cellH / 2);
      for (let j = i + 1; j < stars.length; j++) {
        if (stars[i]!.cluster !== stars[j]!.cluster) continue;
        expect(Math.hypot(stars[i]!.lx - stars[j]!.lx, stars[i]!.ly - stars[j]!.ly)).toBeGreaterThan(MAP.minGap - 1);
      }
    }
  });

  it("새 활동을 더해도 기존 별 자리는 그대로", () => {
    const before = buildStarMap(toInput());
    const last = seedRoadmap[seedRoadmap.length - 1]!;
    const added = [...toInput(), { id: "R-999", term: last.term, start: last.start, end: null, title: "새 봉사", kind: "봉사", major: false, status: "upcoming" as const }];
    const after = buildStarMap(added);
    for (const s of before.stars) {
      const same = after.stars.find((t) => t.id === s.id)!;
      expect(same.lx).toBeCloseTo(s.lx, 6);
      expect(same.ly).toBeCloseTo(s.ly, 6);
    }
    expect(after.stars).toHaveLength(before.stars.length + 1);
  });

  it("같은 입력이면 늘 같은 자리(새로고침해도 뒤섞이지 않음)", () => {
    const a = buildStarMap(toInput());
    const b = buildStarMap([...toInput()].reverse());
    expect(b.stars.map((s) => [s.id, Math.round(s.lx), Math.round(s.ly)])).toEqual(a.stars.map((s) => [s.id, Math.round(s.lx), Math.round(s.ly)]));
  });

  it("위치 보정(offset)을 더한다", () => {
    const base = buildStarMap(toInput()).stars.find((s) => s.id === "R-001")!;
    const input = toInput().map((s) => (s.id === "R-001" ? { ...s, offset: { x: 40, y: -20 } } : s));
    const moved = buildStarMap(input).stars.find((s) => s.id === "R-001")!;
    expect(moved.lx).not.toBe(base.lx);
  });

  it("별 크기 단계: 주요 행사 > 봉사 · 면접 · 부서 > 그 밖", () => {
    expect(tierOf({ major: true, kind: "봉사" })).toBe(1);
    expect(tierOf({ major: false, kind: "봉사" })).toBe(2);
    expect(tierOf({ major: false, kind: "버킷" })).toBe(3);
  });

  it("빈 입력이면 빈 지도", () => {
    expect(buildStarMap([]).stars).toEqual([]);
  });
});

describe("layoutGrid", () => {
  const map = buildStarMap(toInput());
  it("활동이 있는 달마다 칸이 있고, 칸끼리 겹치지 않는다", () => {
    const g = layoutGrid(map, 4);
    for (const c of map.clusters) expect(g.cells.has(c.key)).toBe(true);
    const all = [...g.cells.values()];
    for (let i = 0; i < all.length; i++)
      for (let j = i + 1; j < all.length; j++) expect(Math.abs(all[i]!.x - all[j]!.x) >= MAP.cellW - 1 || Math.abs(all[i]!.y - all[j]!.y) >= MAP.cellH - 60).toBe(true);
  });

  it("기수가 바뀌면 새 줄에서 시작한다", () => {
    const g = layoutGrid(map, 6);
    for (let i = 1; i < map.terms.length; i++) {
      const prevLast = map.terms[i - 1]!.months.map((m) => g.cells.get(`${map.terms[i - 1]!.term}:${m}`)!.y);
      const first = g.cells.get(`${map.terms[i]!.term}:${map.terms[i]!.months[0]}`)!;
      expect(first.y).toBeGreaterThan(Math.max(...prevLast) + MAP.cellH / 2);
    }
  });

  it("넓은 화면은 칸을 여럿, 좁은 화면은 적게", () => {
    expect(bestCols(map, 1440, 760)).toBeGreaterThan(bestCols(map, 390, 700));
  });
});

describe("point3d", () => {
  it("id마다 늘 같은 입체 자리, 가운데(대표 별)는 비우고 타원체 안", () => {
    expect(point3d("R-001")).toEqual(point3d("R-001"));
    for (const r of seedRoadmap) {
      const p = point3d(r.id);
      expect(Math.hypot(p.x, p.y / 0.55, p.z / 0.85)).toBeLessThanOrEqual(1.0001);
      expect(Math.hypot(p.x, p.y / 0.55, p.z / 0.85)).toBeGreaterThan(0.35);
    }
  });
});

