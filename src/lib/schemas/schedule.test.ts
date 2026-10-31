import { describe, expect, it } from "vitest";
import { toScheduleItem } from "./schedule";

describe("toScheduleItem", () => {
  it("확인된 필드만으로도 일정이 된다", () => {
    const item = toScheduleItem({ activityId: "ACT-20261031-C1E8E6", name: "플로깅", activityDate: "2026-10-31" });
    expect(item).toEqual({ id: "ACT-20261031-C1E8E6", title: "플로깅", date: "2026-10-31", startTime: null, place: null, kind: "기타", recruiting: null });
  });

  it("유형 · 모집 상태를 추론한다", () => {
    const item = toScheduleItem({ activityId: "1", name: "x", activityDate: "2026-11-08T00:00:00Z", type: "봉사", status: "OPEN", location: "보육원" });
    expect(item?.kind).toBe("봉사");
    expect(item?.recruiting).toBe(true);
    expect(item?.date).toBe("2026-11-08");
    expect(item?.place).toBe("보육원");
  });

  it("필수 값이 없으면 null", () => {
    expect(toScheduleItem({ name: "x" })).toBeNull();
    expect(toScheduleItem("문자열")).toBeNull();
  });
});
