// 운영진 영역 공통: 탭 · 로그아웃 · requireAdmin (proxy는 1차 관문일 뿐)
import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth/require-admin";
import { isSheetsConfigured } from "@/lib/env";
import { logoutAction } from "../login/actions";

const TABS = [
  ["/admin/activities", "활동 검수", "◫"],
  ["/admin/settings", "사이트 설정", "⚙"],
  ["/admin/resources", "자료함", "▤"],
  ["/admin/ledger", "정산 장부", "₩"],
  ["/admin/notices", "공지사항", "📢"],
  ["/admin/voice", "한마디", "💬"],
  ["/admin/applicants", "지원자", "📄"],
  ["/admin/reviews", "후기 관리", "✎"],
  ["/admin/faq", "FAQ 관리", "?"],
  ["/admin/staff", "임원진", "◎"],
] as const;

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const sheets = isSheetsConfigured();
  return (
    <main className="admin-shell">
      <aside className="admin-sidebar">
        <Link className="admin-logo" href="/">
          ✳ hihigh.
        </Link>
        <p>OPERATIONS</p>
        <nav aria-label="운영진 메뉴">
          {TABS.map(([href, label, icon]) => (
            <Link key={href} href={href}>
              <span aria-hidden>{icon}</span>
              {label}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <a href="/" target="_blank" rel="noopener noreferrer">
            공개 사이트 보기
          </a>
          <form action={logoutAction}>
            <button type="submit">로그아웃</button>
          </form>
        </div>
      </aside>
      <div className="admin-main">
        {!sheets && <div className="admin-alert">지금은 예시 데이터만 보여요. 환경변수(SHEET_ID · 서비스 계정)를 넣어야 검수 · 설정 저장이 됩니다.</div>}
        {children}
      </div>
    </main>
  );
}
