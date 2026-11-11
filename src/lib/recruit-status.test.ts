import { describe, expect, it } from "vitest";
import { recruitStatus } from "./recruit-status";

describe("recruitStatus", () => {
  const today = "2026-11-11";
  const base = { recruit_on: false, recruit_schedule: "", recruit_next_notice: "" };
  it("open while recruiting", () => expect(recruitStatus({ ...base, recruit_on: true }, today)).toBe("open"));
  it("upcoming when a future stage or a next notice exists", () => {
    expect(recruitStatus({ ...base, recruit_schedule: "서류 접수|2027-03-02~2027-03-13" }, today)).toBe("upcoming");
    expect(recruitStatus({ ...base, recruit_next_notice: "3월 첫째 주 예정" }, today)).toBe("upcoming");
  });
  it("closed otherwise", () => expect(recruitStatus({ ...base, recruit_schedule: "서류 접수|2026-09-01~2026-09-10" }, today)).toBe("closed"));
});
