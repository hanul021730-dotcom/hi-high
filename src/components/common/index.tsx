// 공통 조각: 페이지 머리 · 빈 상태 · 오류 안내 · 부서 뱃지 · 예시 데이터 띠 · 공지 띠
import Link from "next/link";
import type { ReactNode } from "react";
import { COPY } from "@/lib/copy";
import { deptLabel, type Dept } from "@/lib/schemas/common";
import type { SiteConfig } from "@/lib/schemas/config";

export function PageHeader({ eyebrow, title, description }: { eyebrow: string; title: ReactNode; description?: string }) {
  return (
    <section className="page-heading container">
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      {description && <p className="lead">{description}</p>}
    </section>
  );
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">✳</div>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
    </div>
  );
}

export function ErrorNotice({ title, description, href, linkLabel }: { title: string; description?: string; href?: string; linkLabel?: string }) {
  return (
    <div className="error-notice" role="status">
      <strong>{title}</strong>
      {description && <p>{description}</p>}
      {href && linkLabel && (
        <a href={href} target="_blank" rel="noopener noreferrer" className="text-link">
          {linkLabel} <span>↗</span>
        </a>
      )}
    </div>
  );
}

/** 부서 → CSS 클래스(뱃지 · 캐러셀 색면이 같이 쓴다). */
export const DEPT_CLASS: Record<Dept, string> = { 홍보부: "dept-promo", 문화부: "dept-culture", 봉사부: "dept-volunteer", 공통: "dept-common" };

/** 부서 뱃지는 색 + 글자 (DEV-01 §8). */
export function DeptBadge({ dept }: { dept: Dept }) {
  return <span className={`tag ${DEPT_CLASS[dept]}`}>{deptLabel(dept)}</span>;
}

export function SeedBanner({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div className="seed-banner" role="status">
      {COPY.seedBanner}
    </div>
  );
}

/** FN-P06 공지 띠: notice_on일 때만. */
export function NoticeBar({ config }: { config: SiteConfig }) {
  if (!config.notice_on || !config.notice_text) return null;
  const inner = (
    <>
      {config.notice_text} {config.notice_url && <span aria-hidden>→</span>}
    </>
  );
  return (
    <div className="notice-bar">
      <div className="container">{config.notice_url ? <Link href={config.notice_url}>{inner}</Link> : inner}</div>
    </div>
  );
}
