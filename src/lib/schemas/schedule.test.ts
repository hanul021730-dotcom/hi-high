import { describe, expect, it } from "vitest";
import { archivedSchedule } from "@/lib/schedule-archive";
import { mergeSchedule, toScheduleItem, type ScheduleItem } from "./schedule";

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

  it("숨김(PRIVATE) 활동: 공개 목록에서는 빼고, 운영진 목록에서는 '공개 전'으로 (BL-53)", () => {
    const raw = { activityId: "a1", name: "연말 봉사", activityDate: "2026-12-20", type: "VOLUNTEER", publicStatus: "PRIVATE", memberRecruitmentStatus: "CLOSED" };
    expect(toScheduleItem(raw)).toBeNull();
    expect(toScheduleItem(raw, { includeUnlisted: true })).toEqual({ id: "a1", title: "연말 봉사", date: "2026-12-20", startTime: null, place: null, kind: "봉사", recruiting: null, unlisted: true });
    expect(toScheduleItem({ ...raw, publicStatus: "PUBLIC" }, { includeUnlisted: true })?.unlisted).toBeUndefined();
  });

  it("필수 값이 없으면 null", () => {
    expect(toScheduleItem({ name: "x" })).toBeNull();
    expect(toScheduleItem("문자열")).toBeNull();
  });

  it("실제 신청 사이트 응답: BUCKET · VOLUNTEER · place · 모집 상태 · 정원", () => {
    const base = { activityId: "ACT-20261107-D74EB4", name: "제과제빵 봉사", activityDate: "2026-11-07", startTime: "10:00", place: "자비애빵", publicStatus: "PUBLIC", memberRecruitmentStatus: "OPEN", memberCapacity: 29 };
    expect(toScheduleItem({ ...base, type: "VOLUNTEER", confirmedCount: 22 })).toEqual({ id: "ACT-20261107-D74EB4", title: "제과제빵 봉사", date: "2026-11-07", startTime: "10:00", place: "자비애빵", kind: "봉사", recruiting: true });
    expect(toScheduleItem({ ...base, type: "BUCKET", confirmedCount: 22 })?.kind).toBe("버킷");
  });

  it("정원이 차면 OPEN이어도 마감, 닫힘 상태도 마감", () => {
    const base = { activityId: "1", name: "x", activityDate: "2026-11-08", type: "BUCKET", memberCapacity: 14, memberRecruitmentStatus: "OPEN" };
    expect(toScheduleItem({ ...base, confirmedCount: 14 })?.recruiting).toBe(false);
    expect(toScheduleItem({ ...base, confirmedCount: 3, memberRecruitmentStatus: "CLOSED" })?.recruiting).toBe(false);
  });

  it("취소된 활동은 운영진 목록으로 읽어도 뺀다", () => {
    const base = { activityId: "1", name: "x", activityDate: "2026-11-08", publicStatus: "PRIVATE" };
    expect(toScheduleItem({ ...base, activityStatus: "CANCELLED" }, { includeUnlisted: true })).toBeNull();
    expect(toScheduleItem({ ...base, activityStatus: "ACTIVE" }, { includeUnlisted: true })).not.toBeNull();
  });

  it("공개가 아닌 활동은 일정에서 뺀다", () => {
    expect(toScheduleItem({ activityId: "1", name: "x", activityDate: "2026-11-08", publicStatus: "HIDDEN" })).toBeNull();
    expect(toScheduleItem({ activityId: "1", name: "x", activityDate: "2026-11-08", publicStatus: "public" })).not.toBeNull();
  });
});

const item = (id: string, date: string, extra: Partial<ScheduleItem> = {}): ScheduleItem => ({ id, title: id, date, startTime: null, place: null, kind: "기타", recruiting: null, ...extra });

describe("기수(term)", () => {
  it("신청 사이트가 기수를 주면 term 으로 싣고, 없으면 넣지 않는다", () => {
    expect(toScheduleItem({ activityId: "a", name: "13기 활동", activityDate: "2027-03-02", season: 13 })?.term).toBe(13);
    expect("term" in toScheduleItem({ activityId: "b", name: "기수 없음", activityDate: "2027-03-02" })!).toBe(false);
    expect(toScheduleItem({ activityId: "c", name: "이상한 값", activityDate: "2027-03-02", season: 0 })).toBeNull();
  });
  it("12기 사본은 모두 12기", () => {
    expect(archivedSchedule.every((s) => s.term === 12)).toBe(true);
  });
});

describe("mergeSchedule — 12기까지 고정 사본 + 13기부터 새 신청 사이트", () => {
  it("합쳐서 날짜 · 시간 오름차순, 같은 id 는 새 신청 사이트 쪽", () => {
    const merged = mergeSchedule([item("old", "2026-11-28"), item("dup", "2027-01-01", { title: "사본" })], [item("new", "2027-03-02", { startTime: "10:00" }), item("dup", "2027-01-01", { title: "새 쪽" }), item("new2", "2027-03-02", { startTime: "09:00" })]);
    expect(merged.map((s) => s.id)).toEqual(["old", "dup", "new2", "new"]);
    expect(merged.find((s) => s.id === "dup")?.title).toBe("새 쪽");
  });
  it("새 신청 사이트에서 활동이 지워져도(읽은 목록에 없어도) 사본은 그대로 남는다", () => {
    expect(mergeSchedule([item("old", "2026-10-01")], []).map((s) => s.id)).toEqual(["old"]);
  });
});

describe("12기 고정 사본", () => {
  it("29개, 중복 id 없음, 12기 기간(2026-08 ~ 12월) 안, 날짜순, 공개 전 표시 없음", () => {
    expect(archivedSchedule).toHaveLength(29);
    expect(new Set(archivedSchedule.map((s) => s.id)).size).toBe(29);
    expect(archivedSchedule.map((s) => s.date)).toEqual([...archivedSchedule.map((s) => s.date)].sort());
    for (const s of archivedSchedule) {
      expect(s.date >= "2026-08-01" && s.date <= "2026-12-31").toBe(true);
      expect("unlisted" in s).toBe(false);
      expect(s.recruiting).toBeNull();
      expect(["봉사", "버킷", "기타"]).toContain(s.kind);
    }
  });
});
