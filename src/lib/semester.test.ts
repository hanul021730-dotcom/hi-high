// SCR-P05 로드맵 요약 '하이하이의 1년'(FN-P12a)
import { describe, expect, it } from "vitest";
import { seedRoadmap } from "./seed-roadmap";
import { semesterFlow } from "./semester";

describe("semesterFlow", () => {
  const [first, second] = semesterFlow(seedRoadmap);
  it("1학기는 11기, 2학기는 종강총회까지 끝난 10기를 기준으로 한다(진행 중인 12기 아님)", () => {
    expect(first?.half).toBe(1);
    expect(first?.term).toBe(11);
    expect(second?.half).toBe(2);
    expect(second?.term).toBe(10);
  });
  it("주요 행사를 실제 순서대로", () => {
    expect(first?.events.map((e) => e.label)).toEqual(["OT", "부서부원 모집", "MT", "친목조", "일일호프", "종강총회"]);
    expect(second?.events.map((e) => e.label)).toEqual(["OT", "부서부원 모집", "일일호프", "MT", "종강총회"]);
  });
  it("학기 축은 OT 달 ~ 종강총회 달, 봉사 · 버킷은 기록이 있는 달만", () => {
    expect(first?.months).toEqual([2, 3, 4, 5, 6, 7]);
    expect(second?.months).toEqual([8, 9, 10, 11, 12]);
    expect(first?.service).toEqual([2, 3, 4, 5]);
    expect(first?.bucket).toEqual([2, 3, 4, 5, 6]);
    expect(second?.service).toEqual([9, 11, 12]);
    expect(first?.activities.every((a) => a.kind === "봉사" || a.kind === "버킷")).toBe(true);
    expect(first?.activities.length).toBeGreaterThan(20);
    expect(first?.year).toBe("2026");
  });
  it("같은 데이터면 같은 결과(순서가 바뀌어도)", () => {
    expect(semesterFlow([...seedRoadmap].reverse())).toEqual(semesterFlow(seedRoadmap));
  });
});
