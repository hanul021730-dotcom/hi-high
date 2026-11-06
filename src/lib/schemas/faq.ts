// Faq 탭 (DSGN-02 §2.10) 행 → 도메인 타입, 답변 텍스트 파서 (FN-P19)
import { z } from "zod";
import { sheetBool, sheetInt, sheetText } from "./common";

export const FAQ_TAB = "Faq";
/** 화면에 보이는 순서. 시트 category 칸이 비었거나 모르는 값이면 "기타". */
export const FAQ_CATEGORIES = ["지원", "활동", "부서", "기타"] as const;
export type FaqCategory = (typeof FAQ_CATEGORIES)[number];
const FAQ_CATEGORY_IDS: Record<FaqCategory, string> = { 지원: "apply", 활동: "activity", 부서: "dept", 기타: "etc" };
export const faqCategoryId = (category: FaqCategory) => `faq-${FAQ_CATEGORY_IDS[category]}`;

export const FaqRowSchema = z.object({
  id: z.string().trim().min(1),
  question: z.string().trim().min(1).max(120),
  answer: sheetText.pipe(z.string().min(1).max(2000)),
  order: sheetInt,
  published: sheetBool,
  category: z.preprocess((v) => {
    const s = String(v ?? "").trim();
    return (FAQ_CATEGORIES as readonly string[]).includes(s) ? s : "기타";
  }, z.enum(FAQ_CATEGORIES)),
});

/**
 * 내용이 없는 줄인지. 시트에서 published 열을 체크박스로 만들어 두면 빈 줄에도 FALSE가 들어 있어
 * "빈 줄"로 걸러지지 않는다 — id · 질문 · 답변이 모두 비었으면 문항이 아니라 빈 줄로 본다.
 */
export function isBlankFaqRow(cells: Record<string, string>): boolean {
  return ["id", "question", "answer"].every((key) => (cells[key] ?? "").trim() === "");
}

export type FaqItem = { id: string; category: FaqCategory; question: string; answer: string; order: number };
/** 운영진 화면용: 숨긴 문항까지. */
export type FaqAdminItem = FaqItem & { published: boolean };

/** 카테고리 순서대로 묶는다. 문항이 없는 카테고리는 뺀다. 안의 순서는 order 오름차순. */
export function groupFaq<T extends FaqItem>(items: readonly T[]): { category: FaqCategory; items: T[] }[] {
  return FAQ_CATEGORIES.map((category) => ({
    category,
    items: items.filter((i) => i.category === category).sort((a, b) => a.order - b.order || a.id.localeCompare(b.id)),
  })).filter((g) => g.items.length > 0);
}

// ── 운영진 FAQ 관리 (FN-A15) ──

export const FAQ_COLUMNS = ["id", "question", "answer", "order", "published", "category"];
/** 답변을 아직 못 받은 문항의 자리 표시. 공개 화면은 이 값 대신 안내 문구를 보여 준다. */
export const FAQ_PLACEHOLDER_ANSWER = ".";
export const isPlaceholderAnswer = (answer: string) => answer.trim() === FAQ_PLACEHOLDER_ANSWER;

const faqId = z.string().trim().min(1).max(40);
const formBool = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

export const FaqSaveInputSchema = z.object({
  id: faqId.optional(), // 없으면 추가
  category: z.enum(FAQ_CATEGORIES, { message: "분류를 골라 주세요" }),
  question: z.string().trim().min(1, "질문을 적어 주세요").max(120, "질문은 120자까지"),
  // 비워 두면 자리 표시(".")로 저장해 두고 나중에 채운다
  answer: z.preprocess((v) => (String(v ?? "").trim() === "" ? FAQ_PLACEHOLDER_ANSWER : v), z.string().trim().max(2000, "답변은 2000자까지")),
  order: z.preprocess((v) => (v === "" || v == null ? undefined : Number(v)), z.number().int("순서는 정수예요").min(0).max(9999).optional()),
  published: formBool,
});
export type FaqSaveInput = z.infer<typeof FaqSaveInputSchema>;

export const SetFaqPublishedInputSchema = z.object({ id: faqId, published: z.boolean() });
export const DeleteFaqInputSchema = z.object({ id: faqId });

/** 새 문항 id: F-{3자리 순번}(기존 `F-숫자` 중 최대 + 1). 다른 형식의 id는 무시한다. */
export function nextFaqId(ids: readonly string[]): string {
  let max = 0;
  for (const id of ids) {
    const m = /^F-(\d{1,5})$/.exec(id);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `F-${String(max + 1).padStart(3, "0")}`;
}

/** 답변 한 줄 안의 조각: 글자 또는 링크. 링크는 https 주소와 이 사이트의 경로만 만든다. */
export type AnswerSegment = { kind: "text"; text: string } | { kind: "link"; text: string; href: string; external: boolean };

const SITE_PATHS = "apply|finance|privacy|schedule|activities|executives|recruit|voice|about|faq";
const LINK_RE = new RegExp(`(https://[^\\s<>"')]+|(?<![\\w/.])/(?:${SITE_PATHS})(?:/[\\w-]+)*(?![\\w-]))`, "g");
const TRAILING_PUNCT = /[.,;:!?]+$/;

/** 한 문단을 글자 · 링크 조각으로. HTML은 만들지 않는다(DEV-01 원칙 8). */
export function linkifyParagraph(paragraph: string): AnswerSegment[] {
  const out: AnswerSegment[] = [];
  let last = 0;
  for (const m of paragraph.matchAll(LINK_RE)) {
    const start = m.index ?? 0;
    let url = m[0];
    const trail = TRAILING_PUNCT.exec(url)?.[0] ?? "";
    if (trail) url = url.slice(0, -trail.length);
    if (start > last) out.push({ kind: "text", text: paragraph.slice(last, start) });
    out.push({ kind: "link", text: url, href: url, external: url.startsWith("https://") });
    last = start + url.length;
  }
  if (last < paragraph.length) out.push({ kind: "text", text: paragraph.slice(last) });
  return out;
}

/** 답변을 빈 줄 기준 문단으로 나누고 각 문단의 링크를 찾는다. */
export function parseAnswer(answer: string): AnswerSegment[][] {
  return answer
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map(linkifyParagraph);
}
