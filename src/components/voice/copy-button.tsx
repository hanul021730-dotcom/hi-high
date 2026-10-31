"use client";
// FN-A09 [에이전트용 복사]: 서버가 만든 텍스트를 클립보드에 넣는다.
import { useState } from "react";

export function CopyButton({ text, count }: { text: string; count: number }) {
  const [message, setMessage] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setMessage(`${count}건 복사했어요`);
    } catch {
      setMessage("복사하지 못했어요. 브라우저 권한을 확인해 주세요.");
    }
    setTimeout(() => setMessage(""), 3000);
  }
  return (
    <span className="copy-button-wrap">
      <button type="button" className="button button-white" onClick={copy} disabled={count === 0}>
        에이전트용 복사
      </button>
      {message && (
        <small role="status" className="muted">
          {message}
        </small>
      )}
    </span>
  );
}
