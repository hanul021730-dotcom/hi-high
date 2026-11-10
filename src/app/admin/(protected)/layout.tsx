// 운영진 영역 공통: 메뉴 · 로그아웃 · requireAdmin (proxy는 1차 관문일 뿐)
// 메뉴 묶음 · 아이콘 · 지금 메뉴 표시는 AdminNav(BL-54)
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminNav } from "@/components/admin/admin-nav";
import { isAdmin } from "@/lib/auth/require-admin";
import { isSheetsConfigured } from "@/lib/env";
import { logoutAction } from "../login/actions";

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
        <AdminNav />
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
