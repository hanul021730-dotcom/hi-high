// 공통 조각: 페이지 머리 · 빈 상태 · 오류 안내 · 부서 뱃지 · 예시 데이터 띠 · 공지 띠
import Link from "next/link";
import type { ReactNode } from "react";
import { COPY } from "@/lib/copy";
import { deptLabel, type Dept } from "@/lib/schemas/common";
import type { SiteConfig } from "@/lib/schemas/config";

/**
 * 안쪽 화면 공통 머리(2026-11-13): 첫 화면 '부서 소개'와 같은 짙은 초록 띠.
 * 영문 한 단어(Playfair 이탤릭 · 라임) → 한글 제목 → 설명. 오른쪽에는 같은 영문을 크게 흐리게 깔거나(`art`가 없을 때) 그림을 둔다.
 * 스크롤 연출 없이 색 · 글꼴만으로 첫 화면과 이어지게 한다.
 */
export function PageHeader({ eyebrow, title, description, art }: { eyebrow: string; title: ReactNode; description?: string; art?: ReactNode }) {
  return (
    <header className="page-band">
      <div className="container page-band-inner">
        <div>
          <p className="page-band-en" lang="en">
            {eyebrow}
          </p>
          <h1>{title}</h1>
          {description && <p className="page-band-lead">{description}</p>}
        </div>
        {art && <div className="page-band-art">{art}</div>}
      </div>
      {!art && (
        <span className="page-band-ghost" lang="en" aria-hidden>
          {eyebrow}
        </span>
      )}
    </header>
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
