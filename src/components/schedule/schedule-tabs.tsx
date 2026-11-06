// SCR-P05 일정 탭 (FN-P12): 로드맵 · 캘린더를 서로 다른 주소의 탭으로. 서버에서 그리는 링크 두 개.
import Link from "next/link";

const TABS = [
  { key: "roadmap", label: "로드맵", href: "/schedule/roadmap" },
  { key: "calendar", label: "캘린더", href: "/schedule" },
] as const;

export function ScheduleTabs({ current }: { current: (typeof TABS)[number]["key"] }) {
  return (
    <nav className="container schedule-tabs" aria-label="일정 보기">
      {TABS.map((t) => (
        <Link key={t.key} href={t.href} aria-current={t.key === current ? "page" : undefined}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
