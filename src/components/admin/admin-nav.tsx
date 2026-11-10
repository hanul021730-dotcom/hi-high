"use client";
// 운영진 메뉴 (BL-54): 묶음(콘텐츠 · 사람 · 운영 · 설정) + 같은 굵기의 단색 선 아이콘 + 지금 보는 메뉴 표시(aria-current).
// 예전에는 이모지(📢 💬 📄)와 기호(◫ ⚙ ▤)가 섞여 공지사항만 빨갛게 튀었다. 아이콘은 currentColor로 그려 글자색을 따른다.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

type IconName = "check" | "pen" | "megaphone" | "question" | "bubble" | "doc" | "people" | "folder" | "wallet" | "sliders";

const GROUPS: { title: string; items: [href: string, label: string, icon: IconName][] }[] = [
  {
    title: "콘텐츠",
    items: [
      ["/admin/activities", "활동 검수", "check"],
      ["/admin/reviews", "후기 관리", "pen"],
      ["/admin/notices", "공지사항", "megaphone"],
      ["/admin/faq", "FAQ 관리", "question"],
      ["/admin/voice", "한마디", "bubble"],
    ],
  },
  {
    title: "사람",
    items: [
      ["/admin/applicants", "지원자", "doc"],
      ["/admin/staff", "임원진", "people"],
    ],
  },
  {
    title: "운영",
    items: [
      ["/admin/resources", "자료함", "folder"],
      ["/admin/ledger", "정산 장부", "wallet"],
    ],
  },
  { title: "설정", items: [["/admin/settings", "사이트 설정", "sliders"]] },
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
};

function Icon({ name }: { name: IconName }) {
  return (
    <svg className="admin-nav-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {PATHS[name]}
    </svg>
  );
}

export function AdminNav() {
  const pathname = usePathname();
  const nav = useRef<HTMLElement>(null);
  // 휴대폰에서는 메뉴가 가로 한 줄이라, 지금 메뉴가 화면 밖이면 그 자리로 가로 스크롤한다(세로 사이드바에서는 움직임 없음)
  useEffect(() => {
    const root = nav.current;
    const current = root?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!root || !current || root.scrollWidth <= root.clientWidth) return;
    root.scrollTo({ left: current.offsetLeft - (root.clientWidth - current.offsetWidth) / 2 });
  }, [pathname]);
  return (
    <nav ref={nav} aria-label="운영진 메뉴" className="admin-nav">
      {GROUPS.map((group) => (
        <div key={group.title} className="admin-nav-group" role="group" aria-labelledby={`admin-nav-${group.title}`}>
          <p id={`admin-nav-${group.title}`} className="admin-nav-title">
            {group.title}
          </p>
          {group.items.map(([href, label, icon]) => {
            const current = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link key={href} href={href} aria-current={current ? "page" : undefined}>
                <Icon name={icon} />
                {label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
