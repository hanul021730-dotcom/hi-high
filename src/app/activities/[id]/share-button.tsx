"use client";

import { useState } from "react";

export function ShareButton({ title }: { title: string }) {
  const [message, setMessage] = useState("");
  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else { await navigator.clipboard.writeText(url); setMessage("링크를 복사했어요."); }
    } catch (error) {
      if ((error as Error).name !== "AbortError") setMessage("공유하지 못했어요. 주소창의 링크를 복사해 주세요.");
    }
  }
  return <div className="share-wrap"><button type="button" className="share-button" onClick={share}>공유하기</button>{message && <span role="status">{message}</span>}</div>;
}
