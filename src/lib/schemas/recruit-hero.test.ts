import { describe, expect, it } from "vitest";
import { HERO_MAX, HeroFocusInputSchema, moveHero, parseHero, serializeHero } from "./recruit-hero";

const A = "1AbcdefghijklmnopqrstuvwxyzA";
const B = "1AbcdefghijklmnopqrstuvwxyzB";
const C = "1AbcdefghijklmnopqrstuvwxyzC";

describe("recruit hero", () => {
  it("parses lines, defaults focus to center, skips bad and duplicate lines", () => {
    expect(parseHero(`${A}|20|80\nnope|1|2\n${B}\n${A}|1|1\n${C}|500|-3`)).toEqual([
      { fileId: A, x: 20, y: 80 },
      { fileId: B, x: 50, y: 50 },
      { fileId: C, x: 100, y: 0 },
    ]);
  });

  it("round-trips and caps the count", () => {
    const photos = parseHero(`${A}|10|20\n${B}|30|40`);
    expect(parseHero(serializeHero(photos))).toEqual(photos);
    const many = Array.from({ length: HERO_MAX + 3 }, (_, i) => `${A.slice(0, -2)}${String(i).padStart(2, "0")}`).join("\n");
    expect(parseHero(many)).toHaveLength(HERO_MAX);
  });

  it("moves one step and stays at the ends", () => {
    const photos = parseHero(`${A}\n${B}\n${C}`);
    expect(moveHero(photos, B, -1).map((p) => p.fileId)).toEqual([B, A, C]);
    expect(moveHero(photos, A, -1)).toBe(photos);
    expect(moveHero(photos, C, 1)).toBe(photos);
  });

  it("validates focus input", () => {
    expect(HeroFocusInputSchema.safeParse({ fileId: A, x: "30", y: "70" }).success).toBe(true);
    expect(HeroFocusInputSchema.safeParse({ fileId: A, x: 130, y: 0 }).success).toBe(false);
  });
});
