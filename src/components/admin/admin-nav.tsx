"use client";
// 운영진 영역 왼쪽 메뉴: Contents · Recruiting · Tools · Settings 네 묶음. 지금 화면은 aria-current로 표시.
// 맨 위는 작은 ADMIN 뱃지 하나(BL-75, 예전의 큰 '관리자 모드 · 운영진만 볼 수 있어요' 상자는 줄였다).
// 설정에서 공지사항 게시판을 끄면(notices_on) 공지사항 메뉴도 숨긴다(BL-69). 메뉴마다 같은 굵기의 단색 선 아이콘(BL-54, currentColor로 그려 글자색을 따른다). 휴대폰 가로 메뉴에서는 아이콘을 뺀다.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import styles from "./admin-nav.module.css";

type IconName = "check" | "pen" | "megaphone" | "question" | "bubble" | "doc" | "people" | "folder" | "wallet" | "sliders" | "calendar" | "image" | "chart";

const GROUPS: { title: string; links: [href: string, label: string, icon: IconName][] }[] = [
  {
    title: "Contents",
    links: [
      ["/admin/activities", "활동 검수", "check"],
      ["/admin/notices", "공지사항", "megaphone"],
      ["/admin/voice", "한마디", "bubble"],
      ["/admin/faq", "FAQ 관리", "question"],
      ["/admin/staff", "임원진 관리", "people"],
    ],
  },
  {
    title: "Recruiting",
    links: [
      ["/admin/recruit-settings", "모집 설정", "calendar"],
      ["/admin/recruit-photos", "모집 첫 화면 사진", "image"],
      ["/admin/applicants", "지원자 관리", "doc"],
    ],
  },
  {
    title: "Tools",
    links: [
      ["/admin/insights", "인사이트", "chart"],
      ["/admin/resources", "자료함", "folder"],
      ["/admin/ledger", "정산 장부", "wallet"],
    ],
  },
  { title: "Settings", links: [["/admin/settings", "사이트 설정", "sliders"]] },
];

const PATHS: Record<IconName, React.ReactNode> = {
  check: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="m8.5 12.5 2.5 2.5 5-6" />
    </>
  ),
  pen: <path d="M4 20h4L19 9l-4-4L4 16v4zM13 7l4 4" />,
  megaphone: (
    <>
      <path d="M4 10v4h3l8 4V6l-8 4H4z" />
      <path d="M18 9.5a3.5 3.5 0 0 1 0 5" />
    </>
  ),
  question: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.6 9.6a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.4" />
      <path d="M12 16.6v.1" />
    </>
  ),
  bubble: <path d="M4 5.5h16v11H10l-5 3.5v-3.5H4z" />,
  doc: (
    <>
      <path d="M7 3.5h7l4.5 4.5v12.5H7z" />
      <path d="M14 3.5V8h4.5M9.5 13h6M9.5 16.5h6" />
    </>
  ),
  people: (
    <>
      <circle cx="9" cy="8.5" r="3" />
      <path d="M3.5 19.5c0-3 2.5-5 5.5-5s5.5 2 5.5 5" />
      <circle cx="17" cy="9.5" r="2.3" />
      <path d="M16.5 14.6c2.3.1 4 1.7 4 4.4" />
    </>
  ),
  folder: <path d="M3.5 6.5h6l2 2h9v10h-17z" />,
  wallet: (
    <>
      <rect x="3.5" y="6" width="17" height="12.5" rx="2" />
      <path d="M3.5 10h17M15 14.5h2.5" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7.5h9M17 7.5h3M4 16.5h3M11 16.5h9" />
      <circle cx="15" cy="7.5" r="2" />
      <circle cx="9" cy="16.5" r="2" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="14.5" rx="2.5" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
    </>
  ),
  chart: <path d="M4 19.5h16M7 16.5v-5M12 16.5V7M17 16.5v-8" />,
  image: (
    <>
      <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="m5 17.5 5-4.5 3.5 3 2.5-2 3.5 3.2" />
    </>
  ),
};

function Icon({ name }: { name: IconName }) {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {PATHS[name]}
    </svg>
  );
}

export function AdminNav({ logout, noticesOn = true }: { logout: () => Promise<void>; noticesOn?: boolean }) {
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
      <Link href="/admin/activities" className={styles.mode} aria-label="운영진 화면 첫 화면">
        <span className={styles.badge}>
          <svg viewBox="0 0 20 20" aria-hidden>
            <rect x="4" y="9" width="12" height="8" rx="2" />
            <path d="M7 9V6.5a3 3 0 0 1 6 0V9" />
          </svg>
          ADMIN
        </span>
      </Link>
      <nav ref={navRef} aria-label="운영진 메뉴" className={styles.nav}>
        {GROUPS.map((g) => (
          <section key={g.title} className={styles.group} aria-labelledby={`nav-${g.title}`}>
            <h2 id={`nav-${g.title}`}>{g.title}</h2>
            <ul>
              {g.links.filter(([href]) => noticesOn || href !== "/admin/notices").map(([href, label, icon]) => {
                const on = path === href || path.startsWith(`${href}/`);
                return (
                  <li key={href}>
                    <Link href={href} aria-current={on ? "page" : undefined}>
                      <Icon name={icon} />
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
