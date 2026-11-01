"use client";
// SCR-A01 비밀번호 입력 + [보기/숨기기] 토글 (FN-A01). 값은 폼 제출 때만 서버로 간다.
import { useState } from "react";

type Props = { name: string; placeholder?: string; maxLength?: number; autoComplete?: string };

export function PasswordInput({ name, placeholder, maxLength = 200, autoComplete = "current-password" }: Props) {
  const [visible, setVisible] = useState(false);
  return (
    <span className="password-field">
      <input type={visible ? "text" : "password"} name={name} required autoComplete={autoComplete} placeholder={placeholder} maxLength={maxLength} />
      <button type="button" className="password-toggle" onClick={() => setVisible((v) => !v)} aria-pressed={visible} aria-label={visible ? "비밀번호 숨기기" : "비밀번호 보기"}>
        <span aria-hidden="true">{visible ? "🙈" : "👁"}</span> {visible ? "숨기기" : "보기"}
      </button>
    </span>
  );
}
