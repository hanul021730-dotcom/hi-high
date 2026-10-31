// SCR-C01 404 (FN-C02)
import Link from "next/link";
import { COPY } from "@/lib/copy";

export default function NotFound() {
  return (
    <main className="container section">
      <div className="empty-state">
        <div className="empty-icon">✳</div>
        <h3>{COPY.notFoundTitle}</h3>
        <p>{COPY.notFoundHint}</p>
        <p>
          <Link href="/" className="text-link">
            홈으로 →
          </Link>
        </p>
      </div>
    </main>
  );
}
