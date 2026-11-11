import { describe, expect, it } from "vitest";
import { isRecruitOpen, recruitStatus } from "./recruit-status";

describe("recruitStatus", () => {
  const base = { recruit_on: false, recruit_schedule: "", recruit_next_notice: "" };
  const schedule = "서류 접수|2026-11-01~2026-11-20\n면접|2026-11-25";

  it("open only while switched on and inside the intake period", () => {
    expect(recruitStatus({ ...base, recruit_on: true, recruit_schedule: schedule }, "2026-11-11")).toBe("open");
    expect(recruitStatus({ ...base, recruit_on: true, recruit_schedule: schedule }, "2026-11-20")).toBe("open");
  });

  it("closes itself after the intake period even when switched on", () => {
    expect(isRecruitOpen({ ...base, recruit_on: true, recruit_schedule: schedule }, "2026-11-21")).toBe(false);
    // 접수가 끝나면 면접이 남아 있어도 '마감'(다음 접수 안내를 적으면 '예정')
    expect(recruitStatus({ ...base, recruit_on: true, recruit_schedule: schedule }, "2026-11-21")).toBe("closed");
    expect(recruitStatus({ ...base, recruit_on: true, recruit_schedule: schedule, recruit_next_notice: "내년 3월 예정" }, "2026-11-21")).toBe("upcoming");
  });

  it("is upcoming before the intake period starts", () => {
    expect(recruitStatus({ ...base, recruit_on: true, recruit_schedule: schedule }, "2026-10-30")).toBe("upcoming");
  });

  it("falls back to the switch when the intake dates cannot be read", () => {
    expect(recruitStatus({ ...base, recruit_on: true, recruit_schedule: "서류 접수|추후 공지" }, "2026-11-11")).toBe("open");
    expect(recruitStatus({ ...base, recruit_on: true }, "2026-11-11")).toBe("open");
  });

  it("upcoming when a next notice exists, closed otherwise", () => {
    expect(recruitStatus({ ...base, recruit_next_notice: "3월 첫째 주 예정" }, "2026-11-11")).toBe("upcoming");
    expect(recruitStatus({ ...base, recruit_schedule: "서류 접수|2026-09-01~2026-09-10" }, "2026-11-11")).toBe("closed");
  });
});
