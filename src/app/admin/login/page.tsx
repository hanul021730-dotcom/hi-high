// SCR-A01 운영진 로그인 (FN-A01)
// 2026-12-01: 큰 둥근 카드 안에 왼쪽 그림(하이파이브) · 오른쪽 입력, 아래 연한 띠(로고 · 안내 링크). 스타일은 login.module.css 하나에만.
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PasswordInput } from "@/components/admin/password-input";
import { COPY } from "@/lib/copy";
import { isAdmin } from "@/lib/auth/require-admin";
import { safeNextPath } from "@/lib/auth/session";
import { isAuthConfigured } from "@/lib/env";
import { redirect } from "next/navigation";
import { loginAction } from "./actions";
import styles from "./login.module.css";

export const metadata: Metadata = { title: "운영진 로그인", robots: { index: false, follow: false } };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = safeNextPath(sp.next);
  if (await isAdmin()) redirect(next);
  const configured = isAuthConfigured();
  const message = sp.error === "config" || !configured ? COPY.authNotConfigured : sp.error ? COPY.loginFailed : "";
  return (
    <main className={`admin-login ${styles.page}`}>
      <div className={styles.card}>
        <header className={styles.top}>
          <Link href="/" className={styles.brand} aria-label="하이하이 첫 화면">
            <Image src="/images/hihigh-original-hand.png" alt="" width={34} height={32} />
            <span>HI-HIGH</span>
          </Link>
          <span className={styles.badge}>운영진 전용</span>
        </header>

        <div className={styles.body}>
          <div className={styles.art} aria-hidden>
            <span className={styles.blob} />
            <Image src="/images/high-five-hands.png" alt="" width={520} height={293} priority />
            <p>함께 기록하고, 함께 운영해요</p>
          </div>

          <div className={styles.formSide}>
            <h1>운영진 공간</h1>
            <p className={styles.lead}>하이하이의 활동과 기록을 함께 관리해요.</p>
            <form action={loginAction} className={styles.form}>
              <input type="hidden" name="next" value={next} />
              <label>
                <span className={styles.label}>운영진 비밀번호</span>
                <PasswordInput name="password" placeholder="비밀번호 입력" />
              </label>
              {message && (
                <p className={styles.error} role="alert">
                  {message}
                </p>
              )}
              <button className={styles.submit} disabled={!configured}>
                들어가기
              </button>
            </form>
            <p className={styles.help}>
              비밀번호를 모르면 회장에게 물어봐 주세요. <Link href="/">사이트로 돌아가기</Link>
            </p>
          </div>
        </div>

        <footer className={styles.foot}>
          <span className={styles.footBrand}>HI-HIGH</span>
          <Link href="/privacy">개인정보 · 사진 안내</Link>
          <span>작은 실천이 모여 큰 변화를 만듭니다.</span>
        </footer>
      </div>
    </main>
  );
}
