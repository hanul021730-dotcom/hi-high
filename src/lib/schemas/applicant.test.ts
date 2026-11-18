import { describe, expect, it } from "vitest";
import { addDays, ApplicationInputSchema, applicantsToCsv, applicationFileName, applicationObjectKey, formatStageDates, MAX_FILE_BYTES, normalizeContact, objectFileName, parseSchedule, periodMatchesFirstStage, scheduleEndDate, scheduleStatus, validateApplicationFile } from "./applicant";

describe("normalizeContact · ApplicationInputSchema", () => {
  it("숫자만 뽑아 010-0000-0000 으로", () => {
    expect(normalizeContact("010 1234 5678")).toBe("010-1234-5678");
    expect(normalizeContact("+82 10-1234-5678")).toBe(""); // 국가번호는 받지 않는다
    expect(normalizeContact("01012345678")).toBe("010-1234-5678");
    expect(normalizeContact("02-123-4567")).toBe("");
  });
  it("이름 2~20자 · 동의 필수", () => {
    expect(ApplicationInputSchema.safeParse({ name: "홍", contact: "01012345678", agree: "on" }).success).toBe(false);
    expect(ApplicationInputSchema.safeParse({ name: "홍길동", contact: "01012345678", agree: "" }).success).toBe(false);
    const r = ApplicationInputSchema.parse({ name: " 홍길동 ", contact: "010-1234-5678", agree: "on" });
    expect(r).toEqual({ name: "홍길동", contact: "010-1234-5678", agree: true });
    // 시트에서 수식으로 읽히는 이름 · 기호가 든 이름은 받지 않는다
    for (const bad of ["=1+1", "+82", "@홍길동", "홍길동=", "홍/길동", "<b>홍</b>"]) expect(ApplicationInputSchema.safeParse({ name: bad, contact: "01012345678", agree: "on" }).success).toBe(false);
    for (const good of ["Jane Doe", "김 하이", "장-뤽", "홍길동"]) expect(ApplicationInputSchema.safeParse({ name: good, contact: "01012345678", agree: "on" }).success).toBe(true);
  });
});

describe("validateApplicationFile", () => {
  it("pdf · docx · hwp · hwpx 20MB 이하만", () => {
    expect(validateApplicationFile({ name: "a.pdf", type: "application/pdf", size: 3_000_000 })).toEqual({ ok: true, ext: "pdf" });
    expect(validateApplicationFile({ name: "a.HWP", type: "", size: 10 })).toEqual({ ok: true, ext: "hwp" });
    expect(validateApplicationFile({ name: "a.pdf", type: "application/pdf", size: 15 * 1024 * 1024 })).toMatchObject({ ok: true, ext: "pdf" }); // 사진이 든 지원서
    expect(validateApplicationFile({ name: "a.pdf", type: "application/pdf", size: MAX_FILE_BYTES + 1 })).toMatchObject({ ok: false, message: "20MB 이하 파일만 올릴 수 있어요" });
  });
  it("실행 파일 · 이미지 · MIME 불일치는 거절", () => {
    expect(validateApplicationFile({ name: "a.exe", type: "application/octet-stream", size: 10 }).ok).toBe(false);
    expect(validateApplicationFile({ name: "a.jpg", type: "image/jpeg", size: 10 }).ok).toBe(false);
    expect(validateApplicationFile({ name: "a.pdf", type: "text/html", size: 10 }).ok).toBe(false);
    expect(validateApplicationFile({ name: "", type: "", size: 0 }).ok).toBe(false);
  });
  it("파일명 규칙", () => {
    expect(applicationFileName("12", "홍 길/동", "010-1234-5678", "pdf")).toBe("12_홍길동_5678.pdf");
    // 저장소 키: 환경 폴더 / 기수 폴더 / 파일명 + 무작위 꼬리(같은 이름끼리 덮어쓰지 않게). 경로를 벗어나는 글자는 빠진다
    const key = applicationObjectKey({ prefix: "dev", term: "12", name: "홍 길/동", contact: "010-1234-5678", ext: "pdf", nonce: "a1b2c3d4" });
    expect(key).toBe("dev/12기/12_홍길동_5678_a1b2c3d4.pdf");
    expect(applicationObjectKey({ prefix: "prod", term: "../13", name: "../../x", contact: "010-1234-5678", ext: "hwp", nonce: "../zz" })).toBe("prod/13기/13_....x_5678_zz.hwp"); // 슬래시가 빠져 폴더를 벗어나지 못한다
    expect(objectFileName(key)).toBe("12_홍길동_5678_a1b2c3d4.pdf");
  });
});

describe("parseSchedule · scheduleStatus", () => {
  const text = "서류 접수|3/2(월)~3/13(금)\n서류 발표|3/16(월)\n잘못된 줄\n면접|3/18(수)~3/20(금)\n|빈 단계\n최종 발표|3/23(월)";
  const stages = parseSchedule(text, "2027-03-10");
  it("형식이 틀린 줄은 건너뛴다", () => {
    expect(stages.map((s) => s.stage)).toEqual(["서류 접수", "서류 발표", "면접", "최종 발표"]);
    expect(stages[0]).toMatchObject({ start: "2027-03-02", end: "2027-03-13" });
    expect(stages[1]).toMatchObject({ start: "2027-03-16", end: "2027-03-16" });
  });
  it("오늘이 속한 단계와 다음 단계", () => {
    expect(scheduleStatus(stages, "2027-03-10")).toMatchObject({ currentIndex: 0, next: { stage: "서류 발표" } });
    expect(scheduleStatus(stages, "2027-03-17")).toMatchObject({ currentIndex: -1, next: { stage: "면접" } });
    expect(scheduleStatus(stages, "2027-03-30").next).toBeNull();
  });
  it("해를 넘기는 기간 · 종료일 · 날짜 더하기", () => {
    const s = parseSchedule("접수|12/28~1/5", "2026-12-20");
    expect(s[0]).toMatchObject({ start: "2026-12-28", end: "2027-01-05" });
    expect(scheduleEndDate(stages)).toBe("2027-03-23");
    expect(addDays("2027-03-23", 30)).toBe("2027-04-22");
  });
  it("연도 없는 일정이 120일 넘게 지났으면 다음 해로 본다(11월에 보는 3월 일정)", () => {
    const s = parseSchedule("서류 접수|3/2(월)~3/13(금)", "2026-11-04");
    expect(s[0]).toMatchObject({ start: "2027-03-02", end: "2027-03-13" });
    expect(parseSchedule("서류 접수|3/2(월)~3/13(금)", "2026-05-01")[0]).toMatchObject({ start: "2026-03-02", end: "2026-03-13" }); // 49일 전 → 올해
    expect(parseSchedule("서류 접수|2026-3/2~3/13", "2026-11-04")[0]).toMatchObject({ start: "2026-03-02" }); // 연도를 적으면 그대로
  });
  it("날짜가 없는 기간도 단계로는 남는다", () => {
    expect(parseSchedule("최종 발표|추후 공지", "2027-01-01")[0]).toMatchObject({ stage: "최종 발표", start: null, end: null });
  });
});

describe("applicantsToCsv", () => {
  it("따옴표를 이스케이프하고 BOM으로 시작", () => {
    const csv = applicantsToCsv([{ id: "P-20270302-7f3a", submittedAt: "2027-03-02 21:14", term: "12", name: '홍"길동', contact: "010-1234-5678", fileId: "x", fileUrl: "", driveUrl: "", status: "received", note: "", purged: false }]);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain('"홍""길동","010-1234-5678","확인 필요"');
  });
});

describe("schedule cards", () => {
  const today = "2026-11-11";
  it("formats card dates short", () => {
    const [a, b, c] = parseSchedule("서류 접수|1/7(수)~1/28(수)\n서류 합격 발표|1/31\n면접|추후 공지", today);
    expect(formatStageDates(a!)).toBe("1.7 – 1.28");
    expect(formatStageDates(b!)).toBe("1.31");
    expect(formatStageDates(c!)).toBe("추후 공지");
  });
  it("checks the hero period against the first stage", () => {
    const stages = parseSchedule("서류 접수|1/7~1/28\n면접|2/2~2/3", today);
    expect(periodMatchesFirstStage("1/7(수) ~ 1/28(수)", stages, today)).toBe(true);
    expect(periodMatchesFirstStage("1/7 ~ 1/30", stages, today)).toBe(false);
    expect(periodMatchesFirstStage("", stages, today)).toBe(true);
  });
});
