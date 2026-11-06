import "server-only";
// Faq 탭 → 자주 묻는 질문 (FN-P19). 공개 · 600초 · 태그 faq. published=TRUE만 order 오름차순. category(지원 · 활동 · 부서 · 기타) 칸이 없는 시트는 전부 기타로 본다.
import { cache } from "react";
import { TAGS } from "@/lib/cache";
import { isSheetsConfigured } from "@/lib/env";
import { readTabs } from "@/lib/google/sheets";
import { FAQ_TAB, FaqRowSchema, type FaqItem } from "@/lib/schemas/faq";
import { legacyFaq, seedFaq } from "@/lib/seed";

/**
 * 시트 미연결이면 예시 문항, `Faq` 탭이 아직 없으면(읽기 실패 · 헤더 없음) 기존 6문항을 그대로 보여 준다 —
 * 탭을 만들기 전에 배포돼도 /faq가 비지 않게. 탭이 있고 공개 문항이 0건이면 빈 배열(화면이 "준비 중이에요").
 */
export const getFaq = cache(async (): Promise<FaqItem[]> => {
  if (!isSheetsConfigured()) return seedFaq;
  let tab;
  try {
    tab = (await readTabs([FAQ_TAB], { tags: [TAGS.faq] }))[FAQ_TAB];
  } catch (error) {
    console.warn("[repo:faq] tab read failed, using built-in questions", { error: error instanceof Error ? error.message : error });
    return legacyFaq;
  }
  if (!tab || tab.header.length === 0) {
    console.warn("[repo:faq] Faq tab is missing, using built-in questions");
    return legacyFaq;
  }
  const items: FaqItem[] = [];
  const seen = new Set<string>();
  for (const row of tab.rows) {
    const parsed = FaqRowSchema.safeParse(row.cells);
    if (!parsed.success) {
      console.warn("[repo:faq] invalid row", { row: row.rowNumber, id: row.cells["id"], issues: parsed.error.issues.map((i) => i.path.join(".")) });
      continue;
    }
    const r = parsed.data;
    if (!r.published || seen.has(r.id)) continue;
    seen.add(r.id);
    items.push({ id: r.id, category: r.category, question: r.question, answer: r.answer, order: r.order ?? 999 });
  }
  return items.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
});
