// FN-A01a 신청 사이트 임원진 로그인 넘기기 (ADR-18). 화면 없음 — 신청 사이트의 "하이하이 웹으로 로그인" 버튼이 여기로 온다.
// 로그인 안 됨 → /admin/login?next=/admin/apply-sso (proxy가 먼저 보내지만 여기서도 다시 확인) → 토큰 서명 → 신청 사이트로 303.
import { NextResponse } from "next/server";
import { applySsoTarget, signApplySsoToken } from "@/lib/auth/apply-sso";
import { requireAdmin } from "@/lib/auth/require-admin";
import { env } from "@/lib/env";
import { getSiteConfig } from "@/lib/repo/config";

const NO_STORE = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    const login = new URL("/admin/login", request.url);
    login.searchParams.set("next", "/admin/apply-sso");
    return NextResponse.redirect(login, { status: 303, headers: NO_STORE });
  }
  const secret = env().APPLY_SSO_SECRET;
  if (!secret) return new NextResponse("신청 사이트 로그인 연결이 아직 설정되지 않았어요(APPLY_SSO_SECRET).", { status: 503, headers: NO_STORE });
  const config = await getSiteConfig();
  const target = applySsoTarget(config.apply_url, await signApplySsoToken(secret));
  if (!target) return new NextResponse("신청 사이트 주소(apply_url)가 올바르지 않아요.", { status: 500, headers: NO_STORE });
  return NextResponse.redirect(target, { status: 303, headers: NO_STORE });
}
