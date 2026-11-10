import "server-only";
// 신청 사이트 임원진 로그인 (FN-A01a, ADR-18).
// 신청 사이트 로그인 칸에 운영진 비밀번호를 넣으면 하이하이 웹 POST /api/apply-login 이 확인하고, 신청 사이트용 토큰을 서명해 돌려준다.
// 비밀번호는 하이하이 웹(ADMIN_PASSWORD_HASH_B64) 한 곳에만 있다 → 하이하이 웹 비밀번호를 바꾸면 신청 사이트도 같이 바뀐다.
// 운영진 세션 키(SESSION_SECRET)와 섞이지 않게 별도 키(APPLY_SSO_SECRET)를 쓰고, 같은 키를 신청 사이트 Lambda가 검증한다
// (신청 사이트 backend/admin-token.mjs). 신청 사이트 화면(Amplify)이 이 토큰을 Cognito 토큰 자리에 넣어 쓰므로 sub · cognito:username 클레임이 있어야 한다.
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

/** 로그인 요청을 받아 줄 신청 사이트 origin. Config.apply_url의 https origin만(다른 주소의 요청은 CORS로 막는다). */
export function applySiteOrigin(applyUrl: string): string | null {
  let url: URL;
  try {
    url = new URL(applyUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password) return null;
  return url.origin;
}
