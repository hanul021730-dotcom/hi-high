"use client";
// SCR-C02 오류 (FN-C02). 자세한 원인은 서버 로그에만.
import { COPY } from "@/lib/copy";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="container section">
      <div className="empty-state">
        <div className="empty-icon">!</div>
        <h3>{COPY.errorTitle}</h3>
        <p>{COPY.errorHint}</p>
        <p>
          <button className="button button-dark" onClick={() => reset()}>
            다시 시도
          </button>
        </p>
      </div>
    </main>
  );
}
