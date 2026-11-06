import { describe, expect, it } from "vitest";
import { groupTemplates, nextTemplateId, TemplateSaveInputSchema, type TemplateItem } from "./others";

const t = (over: Partial<TemplateItem> & { id: string }): TemplateItem => ({
  category: "운영",
  title: over.id,
  description: "",
  kind: "doc",
  url: "https://example.com/",
  copyUrl: null,
  ownerDept: "",
  order: 999,
  archived: false,
  ...over,
});

describe("nextTemplateId", () => {
  it("짧은 숫자 id의 최대 + 1, 3자리", () => {
    expect(nextTemplateId(["T-001", "T-016", "T-009"])).toBe("T-017");
  });
  it("없으면 T-001", () => {
    expect(nextTemplateId([])).toBe("T-001");
  });
  it("옛 형식(T-YYYYMMDD-xxxx)은 무시", () => {
    expect(nextTemplateId(["T-20261104-ab12", "T-003"])).toBe("T-004");
    expect(nextTemplateId(["T-20261104-ab12"])).toBe("T-001");
  });
});

describe("groupTemplates", () => {
  const all = [
    t({ id: "T-001", category: "OT", order: 6 }),
    t({ id: "T-002", category: "리크루팅", order: 2, title: "B" }),
    t({ id: "T-003", category: "리크루팅", order: 1, title: "A" }),
    t({ id: "T-004", category: "자료", order: 14 }),
    t({ id: "T-005", category: "인수인계", order: 15 }),
    t({ id: "T-006", category: "에이전트", order: 11 }),
    t({ id: "T-007", category: "운영", archived: true }),
  ];
  const board = groupTemplates(all);
  it("폴더 순서 = 폴더 안 최소 order, 폴더 안은 order 순", () => {
    expect(board.folders.map((f) => f.name)).toEqual(["리크루팅", "OT", "에이전트"]);
    expect(board.folders[0]!.items.map((i) => i.title)).toEqual(["A", "B"]);
  });
  it("자료 · 인수인계는 폴더에서 빠지고, 에이전트는 폴더와 자료 탭 양쪽", () => {
    expect(board.folders.some((f) => f.name === "자료" || f.name === "인수인계")).toBe(false);
    expect(board.resources.map((i) => i.id)).toEqual(["T-006", "T-004", "T-005"]);
  });
  it("보관된 행은 보관함으로", () => {
    expect(board.archived.map((i) => i.id)).toEqual(["T-007"]);
    expect(board.folders.flatMap((f) => f.items).some((i) => i.id === "T-007")).toBe(false);
  });
});

describe("TemplateSaveInputSchema", () => {
  const base = { category: "OT", title: "OT 조 배정(+미션)", url: "https://docs.google.com/spreadsheets/d/x" };
  it("새 폴더명(자유 텍스트)을 받는다", () => {
    const r = TemplateSaveInputSchema.parse({ ...base, category: "새 폴더", order: "" });
    expect(r.category).toBe("새 폴더");
    expect(r.order).toBeUndefined();
    expect(r.kind).toBe("");
  });
  it("순서는 숫자로", () => {
    expect(TemplateSaveInputSchema.parse({ ...base, order: "3" }).order).toBe(3);
  });
  it("폴더 30자 · 제목 60자 · 설명 120자 · 담당 20자 초과는 거절", () => {
    expect(TemplateSaveInputSchema.safeParse({ ...base, category: "가".repeat(31) }).success).toBe(false);
    expect(TemplateSaveInputSchema.safeParse({ ...base, title: "가".repeat(61) }).success).toBe(false);
    expect(TemplateSaveInputSchema.safeParse({ ...base, description: "가".repeat(121) }).success).toBe(false);
    expect(TemplateSaveInputSchema.safeParse({ ...base, ownerDept: "가".repeat(21) }).success).toBe(false);
  });
  it("https가 아닌 링크는 거절", () => {
    expect(TemplateSaveInputSchema.safeParse({ ...base, url: "http://example.com" }).success).toBe(false);
    expect(TemplateSaveInputSchema.safeParse({ ...base, copyUrl: "ftp://x" }).success).toBe(false);
  });
  it("폴더 · 제목이 비면 거절", () => {
    expect(TemplateSaveInputSchema.safeParse({ ...base, category: " " }).success).toBe(false);
    expect(TemplateSaveInputSchema.safeParse({ ...base, title: "" }).success).toBe(false);
  });
});
