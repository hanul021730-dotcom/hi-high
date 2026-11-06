// SCR-P10 자주 묻는 질문 (FN-P19): 문항은 시트 Faq 탭에서 읽는다(published · order · category). 아코디언 UI는 기존 그대로.
// 카테고리(지원 · 활동 · 부서 · 기타)별로 묶어 보여 주고, 둘 이상이면 위에 바로가기 칩을 둔다(클라이언트 JS 없이 앵커 링크).
// 답변은 일반 텍스트 — 빈 줄은 문단, https 주소 · 사이트 경로(/apply 등)만 링크로 바꾼다. HTML은 렌더링하지 않는다.
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/common";
import { COPY } from "@/lib/copy";
import { getFaq } from "@/lib/repo/faq";
import { faqCategoryId, groupFaq, isPlaceholderAnswer, parseAnswer, type AnswerSegment } from "@/lib/schemas/faq";

export const metadata: Metadata = { title: "자주 묻는 질문" };

function Segment({ seg }: { seg: AnswerSegment }) {
  if (seg.kind === "text") return <>{seg.text}</>;
  if (seg.external) {
    return (
      <a href={seg.href} target="_blank" rel="noopener noreferrer">
        {seg.text}
      </a>
    );
  }
  return <Link href={seg.href}>{seg.text}</Link>;
}

export default async function FaqPage() {
  const questions = await getFaq();
  const groups = groupFaq(questions);
  const showGroups = groups.length > 1; // 카테고리가 하나뿐(예: 기존 시트)이면 제목 없이 목록만

  return (
    <main>
      <PageHeader eyebrow="FAQ" title="자주 묻는 질문" description="지원과 활동에 대해 자주 묻는 내용이에요." />
      <section className="container section compact">
        {questions.length ? (
          <>
            {showGroups && (
              <nav className="faq-chips" aria-label="질문 분류">
                {groups.map((g) => (
                  <a key={g.category} className="chip" href={`#${faqCategoryId(g.category)}`}>
                    {g.category} <span className="muted">{g.items.length}</span>
                  </a>
                ))}
              </nav>
            )}
            {groups.map((g) => (
              <div key={g.category} className="faq-group" id={faqCategoryId(g.category)}>
                {showGroups && <h2 className="faq-group-title">{g.category}</h2>}
                <div className="faq-list">
                  {g.items.map(({ id, question, answer }) => (
                    <details className="faq-item" key={id}>
                      <summary>{question}</summary>
                      <div className="faq-answer">
                        {/* 답변을 아직 못 받은 문항(시트 값 ".")은 안내 문구로 보여 준다 */}
                        {parseAnswer(isPlaceholderAnswer(answer) ? COPY.faqAnswerPending : answer).map((segments, p) => (
                          <p key={p}>
                            {segments.map((seg, s) => (
                              <Segment key={s} seg={seg} />
                            ))}
                          </p>
                        ))}
                      </div>
                    </details>
                  ))}
                </div>
              </div>
            ))}
          </>
        ) : (
          <EmptyState title="준비 중이에요" description="자주 묻는 질문을 정리하고 있어요. 궁금한 점은 문의 이메일로 알려 주세요." />
        )}
      </section>
    </main>
  );
}
