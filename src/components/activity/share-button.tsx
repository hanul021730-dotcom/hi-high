"use client";
// FN-P11 [공유]: Web Share를 지원하면 공유 시트, 아니면 링크 복사 + "링크를 복사했어요".
import { useState } from "react";
import { COPY } from "@/lib/copy";

export function ShareButton({ url, title }: { url: string; title: string }) {
  const [status, setStatus] = useState<string | null>(null);

  const share = async () => {
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setStatus(COPY.linkCopied);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return; // 공유 시트 닫음
      setStatus(COPY.linkCopyFailed);
    }
    setTimeout(() => setStatus(null), 2500);
  };

  return (
    <span className="share">
      <button type="button" className="button button-white share-button" onClick={share}>
        공유 ↗
      </button>
      {status && (
        <span className="share-status" role="status">
          {status}
        </span>
      )}
    </span>
  );
}
