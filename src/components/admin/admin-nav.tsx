"use client";
// 운영진 영역 왼쪽 메뉴: Contents · Recruiting · Tools · Settings 네 묶음. 지금 화면은 aria-current로 표시.
// 맨 위는 홈페이지 로고 대신 '관리자 모드'임을 바로 알 수 있는 표시(공개 사이트와 헷갈리지 않게).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import styles from "./admin-nav.module.css";

const GROUPS = [
  {
    title: "Contents",
    links: [
      ["/admin/activities", "활동 검수"],
      ["/admin/notices", "공지사항"],
      ["/admin/voice", "한마디"],
      ["/admin/reviews", "후기 관리"],
      ["/admin/faq", "FAQ 관리"],
      ["/admin/staff", "임원진 관리"],
    ],
  },
  {
    title: "Recruiting",
    links: [
      ["/admin/recruit-settings", "모집 설정"],
      ["/admin/recruit-photos", "모집 첫 화면 사진"],
      ["/admin/applicants", "지원자 관리"],
    ],
  },
  {
    title: "Tools",
    links: [
      ["/admin/resources", "자료함"],
      ["/admin/ledger", "정산 장부"],
    ],
  },
  { title: "Settings", links: [["/admin/settings", "사이트 설정"]] },
] as const;

export function AdminNav({ logout }: { logout: () => Promise<void> }) {
  const path = usePathname();
  const navRef = useRef<HTMLElement>(null);
  // 좁은 화면(가로 스크롤 메뉴): 지금 화면 메뉴가 보이게 옆으로 맞춘다
  useEffect(() => {
    const nav = navRef.current;
    const cur = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !cur || nav.scrollWidth <= nav.clientWidth) return;
    nav.scrollLeft = cur.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2;
  }, [path]);
  return (
    <aside className={styles.sidebar}>
      <Link href="/admin/activities" className={styles.mode} aria-label="관리자 모드 첫 화면">
        <span className={styles.badge}>
          <svg viewBox="0 0 20 20" aria-hidden>
            <rect x="4" y="9" width="12" height="8" rx="2" />
            <path d="M7 9V6.5a3 3 0 0 1 6 0V9" />
          </svg>
          ADMIN
        </span>
        <b>관리자 모드</b>
        <small>운영진만 볼 수 있어요</small>
      </Link>
      <nav ref={navRef} aria-label="운영진 메뉴" className={styles.nav}>
        {GROUPS.map((g) => (
          <section key={g.title} className={styles.group} aria-labelledby={`nav-${g.title}`}>
            <h2 id={`nav-${g.title}`}>{g.title}</h2>
            <ul>
              {g.links.map(([href, label]) => {
                const on = path === href || path.startsWith(`${href}/`);
                return (
                  <li key={href}>
                    <Link href={href} aria-current={on ? "page" : undefined}>
                      {label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </nav>
      <div className={styles.bottom}>
        <a href="/" target="_blank" rel="noopener noreferrer">
          공개 사이트 보기
        </a>
        <form action={logout}>
          <button type="submit">로그아웃</button>
        </form>
      </div>
    </aside>
  );
}
