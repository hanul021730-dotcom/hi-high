// SCR-P05 별자리용 짧은 활동명(FN-P12a)
import { describe, expect, it } from "vitest";
import { shortTitle, shortTitles } from "./short-title";

describe("shortTitle", () => {
  it("요청 예시대로 줄인다", () => {
    expect(shortTitle("DMC 실버타운 어르신 말벗 봉사")).toBe("어르신 말벗 봉사");
    expect(shortTitle("우리동네 페스티벌 안전관리 봉사")).toBe("축제 봉사");
  });
  it("괄호 속 덧붙임 · 꾸밈말을 덜고 뒤쪽 핵심어를 남긴다", () => {
    expect(shortTitle("사랑의 몰래산타 대작전(어린이집 산타봉사)")).toBe("몰래산타 대작전");
    expect(shortTitle("굿네이버스 마라톤 보조 봉사")).toBe("마라톤 봉사");
    expect(shortTitle("봄빛축제 안전관리 봉사")).toBe("봄빛축제 봉사");
  });
  it("줄인 이름이 모호한 말로 시작하면 앞말을 남긴다", () => {
    expect(shortTitle("친목조 이벤트 시작")).toBe("친목조 이벤트 시작");
  });
  it("짧은 이름은 그대로", () => {
    expect(shortTitle("OT")).toBe("OT");
    expect(shortTitle("중간고사 이벤트")).toBe("중간고사 이벤트");
  });
});

describe("shortTitles", () => {
  it("같은 달에 겹치면 구분되는 앞말을 남긴다", () => {
    const m = shortTitles([
      { id: "a", title: "우리동네 페스티벌 안전관리 봉사" },
      { id: "b", title: "어린이날 축제 안전관리 봉사" },
      { id: "c", title: "DMC 실버타운 어르신 말벗 봉사" },
    ]);
    expect(m.get("a")).toBe("우리동네 축제 봉사");
    expect(m.get("b")).toBe("어린이날 축제 봉사");
    expect(m.get("c")).toBe("어르신 말벗 봉사");
  });
  it("시트에서 정한 이름은 그대로 쓴다", () => {
    expect(shortTitles([{ id: "a", title: "아주 긴 활동 이름 봉사", fixed: "긴 봉사" }]).get("a")).toBe("긴 봉사");
  });
});
