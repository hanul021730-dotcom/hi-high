import "server-only";
// 신청 사이트 임원진 로그인 넘기기 (FN-A01a, ADR-18).
// 하이하이 웹에 로그인한 운영진에게 신청 사이트용 토큰을 서명해 주고, 신청 사이트 주소의 #hh_token= 으로 넘긴다.
// 두 사이트는 도메인이 달라(vercel.app ↔ cloudfront.net) 쿠키를 같이 쓸 수 없다. 운영진 세션 키(SESSION_SECRET)와 섞이지 않게
// 별도 키(APPLY_SSO_SECRET)를 쓰고, 같은 키를 신청 사이트 Lambda가 검증한다(backend/index.mjs verifyAdminToken).
// 신청 사이트 화면(Amplify)이 이 토큰을 Cognito 토큰 자리에 넣어 쓰므로 sub · cognito:username 클레임이 있어야 한다.
import { SignJWT } from "jose";

export const APPLY_SSO_ISSUER = "hihigh-web";
export const APPLY_SSO_AUDIENCE = "hihigh-apply";
export const APPLY_SSO_USERNAME = "hihigh-admin";
export const APPLY_SSO_TTL_SECONDS = 60 * 60 * 8; // 8시간 — 원래 Cognito 토큰 유효시간과 같다

export async function signApplySsoToken(secret: string): Promise<string> {
  return new SignJWT({ role: "admin", "cognito:username": APPLY_SSO_USERNAME, username: APPLY_SSO_USERNAME, token_use: "id" })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer(APPLY_SSO_ISSUER)
    .setAudience(APPLY_SSO_AUDIENCE)
    .setSubject(APPLY_SSO_USERNAME)
    .setJti(crypto.randomUUID())
    .setIssuedAt()
    .setExpirationTime(`${APPLY_SSO_TTL_SECONDS}s`)
    .sign(new TextEncoder().encode(secret));
}

/** 토큰을 넘길 신청 사이트 주소. Config.apply_url의 https origin만 쓴다(경로 · 쿼리 · 다른 프로토콜은 버림 → open redirect 방지). */
export function applySsoTarget(applyUrl: string, token: string): string | null {
  let url: URL;
  try {
    url = new URL(applyUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password) return null;
  return `${url.origin}/#hh_token=${encodeURIComponent(token)}`;
}
