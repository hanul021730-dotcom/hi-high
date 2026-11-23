// SCR-P10 자주 묻는 질문 (FN-P19): 문항은 시트 Faq 탭에서 읽는다(published · order · category).
// 2026-11-10 리디자인: 상단 제목 + 작은 일러스트, 검색(질문 · 답변), 카테고리 탭(실제 개수), 얇은 구분선 아코디언(faq-browser.tsx).
// 2026-11-23 맨 아래 문의 안내: 카카오톡 채널 바로가기(설정값 kakao_channel_url, 비어 있으면 숨김).
// 답변은 일반 텍스트 — 빈 줄은 문단, https 주소 · 사이트 경로(/apply 등)만 링크로 바꾼다. HTML은 렌더링하지 않는다.
import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/common";
import { FaqBrowser, type FaqEntry } from "@/components/faq/faq-browser";
import styles from "@/components/faq/faq.module.css";
import { COPY, FAQ_CONTACT_COPY } from "@/lib/copy";
import { getSiteConfig } from "@/lib/repo/config";
import { getFaq } from "@/lib/repo/faq";
import { groupFaq, isPlaceholderAnswer, parseAnswer } from "@/lib/schemas/faq";

export const metadata: Metadata = { title: "자주 묻는 질문", description: "지원과 활동에 대해 자주 묻는 내용을 모았어요." };

/** 상단 장식: 질문 말풍선 두 개 + 잎사귀 가지(배경 · 테두리 없이) */
function FaqArt() {
  return (
    <svg className={styles.art} viewBox="0 0 200 150" aria-hidden>
      <path className={styles.spark} d="M14 34l12 6M20 18l9 12M10 54h13" />
      <path className={styles.bubble} d="M78 22c-24 0-42 13-42 31 0 10 6 19 15 25l-8 16 21-10c4 1 9 1 14 1 24 0 42-13 42-31S102 22 78 22z" />
      <path className={styles.mark} d="M70 44c0-6 4-10 9-10s9 4 9 9c0 6-8 7-8 14" />
      <circle className={styles.dot} cx="80" cy="66" r="2.6" />
      <path className={styles.bubble2} d="M126 62c-19 0-33 10-33 23 0 13 14 23 33 23 3 0 6 0 9-1l15 9-4-14c8-4 13-10 13-17 0-13-14-23-33-23z" />
      <path className={styles.mark} d="M119 78c0-4 3-7 7-7s7 3 7 7c0 5-6 5-6 10" />
      <circle className={styles.dot} cx="127" cy="96" r="2.2" />
      <path className={styles.stem} d="M134 140c18-4 32-16 40-34 6-14 10-30 18-46" />
      <path className={styles.leaf} d="M176 100c8-10 18-12 22-10-4 9-12 14-22 10z" />
      <path className={styles.leafLight} d="M168 116c10-6 20-4 24-1-6 7-15 8-24 1z" />
      <path className={styles.leaf} d="M181 82c-3-11 1-21 5-24 4 9 2 18-5 24z" />
      <path className={styles.leafLight} d="M188 66c2-10 8-16 12-17 0 9-5 15-12 17z" />
      <path className={styles.leaf} d="M163 108c-10-3-15-11-15-15 9 1 14 7 15 15z" />
      <path className={styles.leafLight} d="M150 126c-10 1-17-4-19-8 9-2 15 2 19 8z" />
    </svg>
  );
}

export default async function FaqPage() {
  const [questions, config] = await Promise.all([getFaq(), getSiteConfig()]);
  const kakaoUrl = config.kakao_channel_url;
  const groups = groupFaq(questions);
  const entries: FaqEntry[] = groups.flatMap((g) =>
    g.items.map(({ id, category, question, answer }) => {
      // 답변을 아직 못 받은 문항(시트 값 ".")은 안내 문구로 보여 준다
      const body = isPlaceholderAnswer(answer) ? COPY.faqAnswerPending : answer;
      return { id, category, question, paragraphs: parseAnswer(body), text: isPlaceholderAnswer(answer) ? "" : answer };
    }),
  );

  return (
    <main>
      <PageHeader eyebrow="FAQ" title="자주 묻는 질문" art={<FaqArt />} />
      <div className={styles.page}>
      {entries.length ? (
        <FaqBrowser entries={entries} categories={groups.map((g) => g.category)} />
      ) : (
        <EmptyState title="준비 중이에요" description="자주 묻는 질문을 정리하고 있어요. 궁금한 점은 문의 이메일로 알려 주세요." />
      )}
      {kakaoUrl && (
        <section className={styles.contact} aria-labelledby="faq-contact-title">
          <div>
            <h2 id="faq-contact-title">{FAQ_CONTACT_COPY.title}</h2>
            <p>{FAQ_CONTACT_COPY.description}</p>
          </div>
          <a className={styles.contactButton} href={kakaoUrl} target="_blank" rel="noopener noreferrer">
            {FAQ_CONTACT_COPY.button}
          </a>
        </section>
      )}
      </div>
    </main>
  );
}
