// 운영진 영역 공통: 묶음 메뉴(Contents · Recruiting · Tools · Settings) · 로그아웃 · requireAdmin (proxy는 1차 관문일 뿐)
import { redirect } from "next/navigation";
import { AdminNav } from "@/components/admin/admin-nav";
import { isAdmin } from "@/lib/auth/require-admin";
import { isSheetsConfigured } from "@/lib/env";
import { getSiteConfig } from "@/lib/repo/config";
import { logoutAction } from "../login/actions";

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const sheets = isSheetsConfigured();
  const config = await getSiteConfig();
  return (
    <main className="admin-shell">
      <AdminNav logout={logoutAction} noticesOn={config.notices_on} />
      <div className="admin-main">
        {!sheets && <div className="admin-alert">지금은 예시 데이터만 보여요. 환경변수(SHEET_ID · 서비스 계정)를 넣어야 검수 · 설정 저장이 됩니다.</div>}
        {children}
      </div>
    </main>
  );
}
