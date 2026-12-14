"use client";
// SCR-A12 임원진 한 번에 저장 (FN-A16, 2026-12-14): 저장하는 동안 버튼을 잠가 두 번 · 세 번 보내지 않게 한다.
// 시트 저장이 몇 초 걸려 그 사이 다시 누르거나 Enter를 치면 같은 임원이 여러 줄 추가됐다. 서버도 같은 기수 · 직책 · 이름을 한 사람으로 본다.
import { useFormStatus } from "react-dom";

export function SubmitOnceButton({ className, children, pendingText = "저장하는 중이에요…" }: { className?: string; children: React.ReactNode; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button className={className} type="submit" disabled={pending} aria-disabled={pending}>
      {pending ? pendingText : children}
    </button>
  );
}
