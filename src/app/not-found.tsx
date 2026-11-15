// SCR-C01 404 (FN-C02). 2026-11-14: 안쪽 화면과 같은 초록 띠 + 갈 곳 버튼 둘.
import Link from "next/link";
import { PageHeader } from "@/components/common";
import { COPY } from "@/lib/copy";

export default function NotFound() {
  return (
    <main>
      <PageHeader eyebrow="Not found" title={COPY.notFoundTitle} description={COPY.notFoundHint} />
      <section className="container section compact not-found-actions">
        <Link href="/" className="button button-dark">
          홈으로
        </Link>
        <Link href="/activities" className="button button-line">
          활동 둘러보기
        </Link>
      </section>
    </main>
  );
}
