import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { APPLICATION_URL } from "@/lib/links";

export const metadata: Metadata = { title: "자주 묻는 질문" };

const questions = [
  {
    question: "하이하이는 어떤 동아리인가요?",
    answer: <>하이하이는 함께 봉사하고, 각자의 재능으로 좋은 변화를 만들어 가는 동아리입니다. 자세한 소개는 <Link href="/">첫 화면</Link>에서 볼 수 있습니다.</>,
  },
  {
    question: "예정된 활동은 어디에서 확인하나요?",
    answer: <><Link href="/calendar">일정</Link>에서 날짜를, <Link href="/activities">활동</Link>에서 활동별 내용을 확인할 수 있습니다. 새 일정이 등록되면 이곳에 반영됩니다.</>,
  },
  {
    question: "활동은 어떻게 신청하나요?",
    answer: <>사이트의 ‘활동 신청’ 버튼을 누르면 <a href={APPLICATION_URL}>별도 신청 페이지</a>로 이동합니다. 신청 방법과 모집 조건은 해당 페이지에서 확인할 수 있습니다.</>,
  },
  {
    question: "처음 참여할 때 준비할 것이 있나요?",
    answer: <>활동마다 준비물과 장소가 다를 수 있습니다. 참여하려는 활동의 안내를 먼저 확인해 주시기 바랍니다. 세부 내용은 운영진이 확정하는 대로 업데이트합니다.</>,
  },
  {
    question: "동아리 활동과 장부 기록은 어디서 볼 수 있나요?",
    answer: <><Link href="/dashboard">대시보드</Link>에서 활동 현황과 운영진이 공개한 장부 항목을 볼 수 있습니다.</>,
  },
];

export default function FaqPage() {
  return <main>
    <PageHeader eyebrow="FAQ" title="자주 묻는 질문" description="하이하이에 대해 자주 묻는 내용을 안내합니다." />
    <section className="container section compact">
      <p className="faq-intro">아래 답변은 사이트 구성을 위한 임시 안내입니다. 실제 운영 방식은 운영진이 확정한 뒤 수정할 예정입니다.</p>
      <div className="faq-list">
        {questions.map(({ question, answer }) => <details className="faq-item" key={question}>
          <summary>{question}</summary>
          <div className="faq-answer"><p>{answer}</p></div>
        </details>)}
      </div>
    </section>
  </main>;
}
