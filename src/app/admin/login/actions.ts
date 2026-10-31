"use server";
// FN-A01 로그인 · FN-A02 로그아웃 (DSGN-03 §2.1 · 2.2)
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { passwordVersion, verifyPassword } from "@/lib/auth/password";
import { safeNextPath, SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/auth/session";
import { env, isAuthConfigured } from "@/lib/env";

export async function loginAction(formData: FormData): Promise<void> {
  const next = safeNextPath(formData.get("next"));
  const password = String(formData.get("password") ?? "").slice(0, 200);
  if (!isAuthConfigured()) redirect(`/admin/login?error=config&next=${encodeURIComponent(next)}`);
  await new Promise((r) => setTimeout(r, 1000)); // 무차별 대입 완화
  if (!password || !(await verifyPassword(password))) redirect(`/admin/login?error=1&next=${encodeURIComponent(next)}`);
  const secret = env().SESSION_SECRET!;
  const token = await signSession(secret, { role: "admin", pv: await passwordVersion() });
  (await cookies()).set(SESSION_COOKIE, token, { ...sessionCookieOptions, secure: process.env.NODE_ENV === "production" });
  redirect(next);
}

export async function logoutAction(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/admin/login");
}
