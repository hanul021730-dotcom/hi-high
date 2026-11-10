// 임원진 토큰 검증 — 하이하이 웹(hihigh-web)이 서명한 HS256 토큰만 통과시킵니다.
// 2026-11-10: Cognito 로그인 대신 하이하이 웹 운영진 로그인으로 바꿈 (하이하이 웹 레포 FN-A01a, ADR-18).
// 하이하이 웹 /admin/apply-sso 가 같은 비밀키(APPLY_SSO_SECRET)로 서명해 이 사이트 주소 #hh_token= 으로 넘겨 줍니다.
// 외부 패키지 없이 Node 기본 crypto 만 씁니다.
import { createHmac, timingSafeEqual } from "node:crypto";

export const ISSUER = "hihigh-web";
export const AUDIENCE = "hihigh-apply";
const MAX_TTL_SECONDS = 60 * 60 * 8 + 60; // 하이하이 웹이 8시간짜리로 발급. 더 긴 토큰은 받지 않음
const CLOCK_SKEW_SECONDS = 60;

const b64url = (buf) => buf.toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

function parsePart(part) {
  if (!/^[A-Za-z0-9_-]+$/.test(part)) return null;
  try {
    return JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

/**
 * Authorization 헤더 값(토큰 그대로 또는 "Bearer 토큰")을 검증합니다.
 * 통과하면 클레임 객체, 아니면 null. secret 이 없거나 32자 미만이면 항상 null(관리자 API 전부 막힘).
 */
export function verifyAdminToken(headerValue, secret, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (typeof secret !== "string" || secret.length < 32) return null;
  if (typeof headerValue !== "string" || headerValue.length > 4096) return null;
  const token = headerValue.replace(/^Bearer\s+/i, "").trim();
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [h, p, s] = parts;

  const header = parsePart(h);
  if (!header || header.alg !== "HS256") return null;

  const expected = Buffer.from(b64url(createHmac("sha256", secret).update(`${h}.${p}`).digest()));
  const given = Buffer.from(s);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;

  const claims = parsePart(p);
  if (!claims || typeof claims !== "object") return null;
  if (claims.iss !== ISSUER || claims.role !== "admin" || typeof claims.sub !== "string") return null;
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!aud.includes(AUDIENCE)) return null;
  if (!Number.isInteger(claims.exp) || !Number.isInteger(claims.iat)) return null;
  if (claims.exp <= nowSeconds - CLOCK_SKEW_SECONDS) return null; // 만료
  if (claims.iat > nowSeconds + CLOCK_SKEW_SECONDS) return null; // 미래 발급
  if (claims.exp - claims.iat > MAX_TTL_SECONDS) return null;
  return claims;
}
