// 일반 텍스트 본문을 문단으로 나누고 https 주소 · 사이트 경로(/apply 등)만 링크로 바꿔 보여 준다(FN-P20 공지 본문).
// HTML은 렌더링하지 않는다(DEV-01 원칙 8). 파서는 FAQ 답변과 같은 것(schemas/faq.ts)을 쓴다.
import Link from "next/link";
import { parseAnswer } from "@/lib/schemas/faq";

export function LinkedText({ text, className }: { text: string; className?: string }) {
  return (
    <div className={className}>
      {parseAnswer(text).map((segments, p) => (
        <p key={p}>
          {segments.map((seg, s) =>
            seg.kind === "text" ? (
              <span key={s}>{seg.text}</span>
            ) : seg.external ? (
              <a key={s} href={seg.href} target="_blank" rel="noopener noreferrer">
                {seg.text}
              </a>
            ) : (
              <Link key={s} href={seg.href}>
                {seg.text}
              </Link>
            ),
          )}
        </p>
      ))}
    </div>
  );
}
