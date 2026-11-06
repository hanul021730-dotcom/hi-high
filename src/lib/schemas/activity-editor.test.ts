// FN-A12 운영진 활동 쓰기 입력 규칙
import { describe, expect, it } from "vitest";
import { CreateActivityInputSchema, photoFileName, sheetSafeText, UpdateActivityInputSchema } from "./activity";
import { ACTIVITY_DEPT_CHOICES, deptLabel } from "./common";

const base = { title: "12기 농촌활동", dept: "봉사부", type: "봉사", date: "2026-10-28", participants: "24", author: "봉사부장", body: "첫 문단\r\n\r\n둘째 문단  ", instagramUrl: "" };

describe("CreateActivityInputSchema", () => {
  it("정상 입력을 정리한다", () => {
    const v = CreateActivityInputSchema.parse(base);
    expect(v.participants).toBe(24);
    expect(v.body).toBe("첫 문단\n\n둘째 문단");
    expect(v.publish).toBe(false);
  });
  it("홍보부는 새 활동에서 고를 수 없다", () => {
    expect(CreateActivityInputSchema.safeParse({ ...base, dept: "홍보부" }).success).toBe(false);
  });
  it("소속 없음(공통)은 고를 수 있다", () => {
    expect(CreateActivityInputSchema.safeParse({ ...base, dept: "공통" }).success).toBe(true);
    expect(deptLabel("공통")).toBe("소속 없음");
    expect(ACTIVITY_DEPT_CHOICES).toEqual(["봉사부", "문화부", "공통"]);
  });
  it("바로 공개하려면 얼굴 확인이 필요하다", () => {
    const r = CreateActivityInputSchema.safeParse({ ...base, publish: true });
    expect(r.success).toBe(false);
    expect(CreateActivityInputSchema.safeParse({ ...base, publish: true, faceCheckConfirmed: true }).success).toBe(true);
  });
  it("인스타 주소는 게시물만, 추적 파라미터를 뗀다", () => {
    expect(CreateActivityInputSchema.parse({ ...base, instagramUrl: "https://instagram.com/p/DfEBHUCAbPd/?utm_source=ig" }).instagramUrl).toBe("https://www.instagram.com/p/DfEBHUCAbPd/");
    expect(CreateActivityInputSchema.safeParse({ ...base, instagramUrl: "https://www.instagram.com/hihigh__official/" }).success).toBe(false);
  });
  it("인원은 비워도 되고, 숫자가 아니면 거절", () => {
    expect(CreateActivityInputSchema.parse({ ...base, participants: "" }).participants).toBeUndefined();
    expect(CreateActivityInputSchema.safeParse({ ...base, participants: "많음" }).success).toBe(false);
  });
});

describe("UpdateActivityInputSchema", () => {
  it("활동 id 형식을 확인한다", () => {
    expect(UpdateActivityInputSchema.safeParse({ ...base, id: "A-20261028-1a2b" }).success).toBe(true);
    expect(UpdateActivityInputSchema.safeParse({ ...base, id: "../x" }).success).toBe(false);
  });
});

describe("photoFileName · sheetSafeText", () => {
  it("순서 번호를 붙이고 위험한 문자를 지운다", () => {
    expect(photoFileName(3, "IMG_001.HEIC", "image/jpeg")).toBe("03_IMG_001.jpg");
    expect(photoFileName(12, 'a/b:c*"d.png', "image/png")).toBe("12_a b c d.png");
    expect(photoFileName(1, ".jpg")).toBe("01_photo.jpg");
  });
  it("수식으로 읽힐 글은 ' 를 붙인다", () => {
    expect(sheetSafeText("=IMPORTXML(1)")).toBe("'=IMPORTXML(1)");
    expect(sheetSafeText("- 목록")).toBe("'- 목록");
    expect(sheetSafeText("평범한 글")).toBe("평범한 글");
  });
});
