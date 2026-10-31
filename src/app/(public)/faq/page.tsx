// SCR-P10 자주 묻는 질문 (codex/green-brand). 문항은 당분간 코드에 둔다 — 바꾸려면 이 파일만 고치면 된다.
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/common";
import { getSiteConfig } from "@/lib/repo/config";

export const metadata: Metadata = { title: "자주 묻는 질문" };

export default async function FaqPage() {
  const config = await getSiteConfig();
  const questions = [
    {
      question: "하이하이는 어떤 동아리인가요?",
      answer: (
        <>
          함께 봉사하고, 각자의 재능으로 좋은 변화를 만들어 가는 동아리예요. 자세한 소개는 <Link href="/#about">첫 화면</Link>과 <Link href="/executives">임원진</Link>에서 볼 수 있어요.
        </>
      ),
    },
    {
      question: "예정된 활동은 어디에서 확인하나요?",
      answer: (
        <>
          <Link href="/schedule">일정</Link>에서 이달의 활동을, <Link href="/activities">활동</Link>에서 지난 활동의 사진과 후기를 볼 수 있어요.
        </>
      ),
    },
    {
      question: "활동은 어떻게 신청하나요?",
      answer: (
        <>
          사이트의 ‘활동 신청’ 버튼을 누르면{" "}
          <a href={config.apply_url} target="_blank" rel="noopener noreferrer">
            신청 사이트
          </a>
          로 이동해요. 모집 조건과 정원은 그곳에서 확인할 수 있어요.
        </>
      ),
    },
    {
      question: "처음 참여할 때 준비할 것이 있나요?",
      answer: <>활동마다 준비물과 장소가 달라요. 참여하려는 활동의 안내를 먼저 확인해 주세요. 세부 내용은 운영진이 확정하는 대로 신청 사이트에 올라와요.</>,
    },
    {
      question: "회비는 어떻게 쓰이나요?",
      answer: config.finance_on ? (
        <>
          <Link href="/finance">회비 내역</Link>에서 월별 수입 · 지출 · 잔액을 볼 수 있어요.
        </>
      ) : (
        <>월별 정산 내역은 운영진이 공개를 결정하면 이 사이트에서 볼 수 있어요. 궁금한 점은 {config.contact_email || "운영진"}으로 문의해 주세요.</>
      ),
    },
    {
      question: "사진이나 글을 내려 달라고 할 수 있나요?",
      answer: (
        <>
          네. <Link href="/privacy">개인정보 · 사진 안내</Link>에 적힌 대로 요청하면 24시간 안에 비공개로 바꿔요.
        </>
      ),
    },
  ];

  return (
    <main>
      <PageHeader eyebrow="FAQ" title="자주 묻는 질문" description="하이하이에 대해 자주 묻는 내용을 안내합니다." />
      <section className="container section compact">
        <div className="faq-list">
          {questions.map(({ question, answer }) => (
            <details className="faq-item" key={question}>
              <summary>{question}</summary>
              <div className="faq-answer">
                <p>{answer}</p>
              </div>
            </details>
          ))}
        </div>
      </section>
    </main>
  );
}
