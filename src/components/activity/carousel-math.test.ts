import { describe, expect, it } from "vitest";
import { cardStyle, cardTabIndex, descLeft, nearestPos, normalizeIndex, spacingFor, visibleIndices, wrapDistance } from "./carousel-math";

describe("wrapDistance · nearestPos", () => {
  it("5장 이상이면 양 끝이 이어진다", () => {
    expect(wrapDistance(7, 0, 8)).toBe(-1);
    expect(wrapDistance(0, 7, 8)).toBe(1);
    expect(wrapDistance(3, 0, 8)).toBe(3);
  });
  it("4장 이하는 접지 않는다", () => {
    expect(wrapDistance(3, 0, 4)).toBe(3);
    expect(nearestPos(0, 3, 4)).toBe(0);
  });
  it("짧은 쪽으로 돌도록 pos를 당긴다", () => {
    expect(nearestPos(0, 7, 8)).toBe(8); // 8 → 7 로 한 칸
    expect(nearestPos(7, 0, 8)).toBe(-1); // -1 → 0 로 한 칸
    expect(nearestPos(2, 4, 8)).toBe(2);
  });
  it("normalizeIndex는 음수도 0..n-1로", () => {
    expect(normalizeIndex(-1, 8)).toBe(7);
    expect(normalizeIndex(9, 8)).toBe(1);
  });
});

describe("cardStyle (FN-P09a 배치 수식)", () => {
  const base = { spacing: 215, hovered: false, isHovered: false };
  it("가운데는 1.12배 · 회전 0 · 선명", () => {
    const s = cardStyle(0, base);
    expect(s.transform).toBe("translate3d(0px, 0px, 0px) rotateY(0deg) scale(1.12)");
    expect(s.filter).toBe("blur(0px) brightness(1)");
    expect(s.opacity).toBe("1");
    expect(s.zIndex).toBe("100");
  });
  it("거리 1: 0.92배 · -26° · 16px 아래 · 흐림 2.2", () => {
    const s = cardStyle(1, base);
    expect(s.transform).toBe("translate3d(215px, 16px, -150px) rotateY(-26deg) scale(0.92)");
    expect(s.filter).toBe("blur(2.2px) brightness(0.88)");
    expect(s.opacity).toBe("0.78");
  });
  it("멀면 최소 0.5배 · 회전 ±48° 제한 · 3.2 밖은 투명", () => {
    const s = cardStyle(-4, base);
    expect(s.transform).toContain("rotateY(48deg) scale(0.5)");
    expect(s.opacity).toBe("0");
  });
  it("호버: 가운데 1.42배 + 무대 -170px, 오른쪽 이웃 +110px, 왼쪽 이웃 -40px", () => {
    expect(cardStyle(0, { ...base, hovered: true, isHovered: true }).transform).toBe("translate3d(-170px, 0px, 0px) rotateY(0deg) scale(1.42)");
    expect(cardStyle(1, { ...base, hovered: true }).transform).toContain("translate3d(155px");
    expect(cardStyle(-1, { ...base, hovered: true }).transform).toContain("translate3d(-425px");
    expect(cardStyle(1, { ...base, hovered: true }).filter).toBe("blur(3.7px) brightness(0.76)");
  });
});

describe("무대 치수", () => {
  it("설명 카드는 확대된 사진 오른쪽 28px", () => {
    expect(descLeft(1180)).toBe(1180 / 2 - 170 + (250 * 1.42) / 2 + 28);
    expect(spacingFor(400)).toBe(150);
    expect(spacingFor(1180)).toBe(215);
  });
  it("가상화: 13장 이하는 전부, 많으면 가운데 ±6", () => {
    expect(visibleIndices(0, 8)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    const v = visibleIndices(0, 24);
    expect(v).toHaveLength(13);
    expect(v).toEqual([0, 1, 2, 3, 4, 5, 6, 18, 19, 20, 21, 22, 23]);
  });
  it("키보드 포커스는 가운데 ±2 안만", () => {
    expect(cardTabIndex(2)).toBe(0);
    expect(cardTabIndex(3)).toBe(-1);
  });
});
