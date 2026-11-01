// SCR-A01 운영진 로그인 (FN-A01)
import type { Metadata } from "next";
import Link from "next/link";
import { PasswordInput } from "@/components/admin/password-input";
import { COPY } from "@/lib/copy";
import { isAdmin } from "@/lib/auth/require-admin";
import { safeNextPath } from "@/lib/auth/session";
import { isAuthConfigured } from "@/lib/env";
import { redirect } from "next/navigation";
import { loginAction } from "./actions";

export const metadata: Metadata = { title: "운영진 로그인", robots: { index: false, follow: false } };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = safeNextPath(sp.next);
  if (await isAdmin()) redirect(next);
  const configured = isAuthConfigured();
  const message = sp.error === "config" || !configured ? COPY.authNotConfigured : sp.error ? COPY.loginFailed : "";
  return (
    <main className="admin-login">
      <div className="login-card">
        <span className="admin-logo">✳ hihigh.</span>
        <p className="eyebrow">OPERATIONS SPACE</p>
        <h1>운영진 공간</h1>
        <p>하이하이의 활동과 기록을 함께 관리해요.</p>
        <form action={loginAction}>
          <input type="hidden" name="next" value={next} />
          <label>
            운영진 비밀번호
            <PasswordInput name="password" placeholder="비밀번호 입력" />
          </label>
          {message && (
            <p className="form-error" role="alert">
              {message}
            </p>
          )}
          <button className="button button-dark submit-button" disabled={!configured}>
            들어가기 →
          </button>
        </form>
        <Link href="/">← 사이트로 돌아가기</Link>
      </div>
    </main>
  );
}
