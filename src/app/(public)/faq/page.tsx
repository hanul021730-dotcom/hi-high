// SCR-P10 자주 묻는 질문 (FN-P19): 문항은 시트 Faq 탭에서 읽는다(published · order). 아코디언 UI는 기존 그대로.
// 답변은 일반 텍스트 — 빈 줄은 문단, https 주소 · 사이트 경로(/apply 등)만 링크로 바꾼다. HTML은 렌더링하지 않는다.
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/common";
import { getFaq } from "@/lib/repo/faq";
import { parseAnswer, type AnswerSegment } from "@/lib/schemas/faq";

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

  return (
    <main>
      <PageHeader eyebrow="FAQ" title="자주 묻는 질문" description="지원과 활동에 대해 자주 묻는 내용이에요." />
      <section className="container section compact">
        {questions.length ? (
          <div className="faq-list">
            {questions.map(({ id, question, answer }) => (
              <details className="faq-item" key={id}>
                <summary>{question}</summary>
                <div className="faq-answer">
                  {parseAnswer(answer).map((segments, p) => (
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
        ) : (
          <EmptyState title="준비 중이에요" description="자주 묻는 질문을 정리하고 있어요. 궁금한 점은 문의 이메일로 알려 주세요." />
        )}
      </section>
    </main>
  );
}
