import { describe, expect, it } from "vitest";
import { formatDotDate } from "../format";
import { seedNotices } from "../seed";
import { SettingsInputSchema, SiteConfigSchema } from "./config";
import { leadingDate, NoticeRowSchema, NoticeSaveInputSchema, sortNotices, type Notice } from "./notice";

describe("NoticeRowSchema", () => {
  const row = { id: "NT-20261106-a1b2", created_at: "2026-11-06 15:30", title: "종강총회 안내", body: "첫 줄\n\n둘째 줄", pinned: "TRUE", hidden: "" };
  it("정상 행을 읽고 본문 줄바꿈을 지킨다", () => {
    const r = NoticeRowSchema.parse(row);
    expect(r.pinned).toBe(true);
    expect(r.hidden).toBe(false);
    expect(r.body).toBe("첫 줄\n\n둘째 줄");
  });
  it("id 형식이 다르거나 제목이 비면 거절", () => {
    expect(NoticeRowSchema.safeParse({ ...row, id: "N-001" }).success).toBe(false);
    expect(NoticeRowSchema.safeParse({ ...row, title: " " }).success).toBe(false);
  });
});

describe("leadingDate", () => {
  it("사이트가 쓴 형식과 시트가 날짜로 바꾼 형식을 모두 읽는다", () => {
    expect(leadingDate("2026-11-06 15:30")).toBe("2026-11-06");
    expect(leadingDate("2026. 11. 6 오후 3:30:00")).toBe("2026-11-06");
    expect(leadingDate("2026/1/5")).toBe("2026-01-05");
    expect(leadingDate("어제")).toBe("");
    expect(leadingDate("2026-13-40")).toBe("");
  });
});

describe("sortNotices", () => {
  const n = (id: string, date: string, seq: number, pinned = false): Notice => ({ id, date, title: id, body: "", pinned, hidden: false, seq });
  it("고정 먼저, 최근 날짜, 같은 날은 나중에 쓴 글 먼저", () => {
    const sorted = sortNotices([n("a", "2026-11-01", 2), n("b", "2026-11-03", 3), n("c", "2026-10-01", 4, true), n("d", "2026-11-03", 5)]);
    expect(sorted.map((x) => x.id)).toEqual(["c", "d", "b", "a"]);
  });
});

describe("NoticeSaveInputSchema", () => {
  it("제목 · 내용은 필수, 고정은 체크박스 값", () => {
    expect(NoticeSaveInputSchema.parse({ title: " 안내 ", body: "내용", pinned: "on" })).toEqual({ title: "안내", body: "내용", pinned: true });
    expect(NoticeSaveInputSchema.parse({ title: "안내", body: "내용", pinned: null }).pinned).toBe(false);
    expect(NoticeSaveInputSchema.safeParse({ title: "", body: "내용", pinned: null }).success).toBe(false);
    expect(NoticeSaveInputSchema.safeParse({ title: "안내", body: " ", pinned: null }).success).toBe(false);
    expect(NoticeSaveInputSchema.safeParse({ id: "X-1", title: "안내", body: "내용", pinned: null }).success).toBe(false);
  });
});

describe("notices_on 설정 · 예시 글", () => {
  it("키가 없으면 꺼짐, 설정 저장은 체크박스 값", () => {
    expect(SiteConfigSchema.parse({}).notices_on).toBe(false);
    expect(SiteConfigSchema.parse({ notices_on: "TRUE" }).notices_on).toBe(true);
    expect(SettingsInputSchema.shape.notices_on.parse("on")).toBe(true);
    expect(SettingsInputSchema.shape.notices_on.parse(null)).toBe(false);
  });
  it("예시 글은 id 형식이 맞고 날짜를 표시할 수 있다", () => {
    expect(seedNotices.every((x) => /^NT-\d{8}-[0-9a-f]{4}$/.test(x.id))).toBe(true);
    expect(formatDotDate(seedNotices[0]?.date ?? "")).toBe("2026.11.01");
  });
});
