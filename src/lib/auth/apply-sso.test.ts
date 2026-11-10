import { describe, expect, it, vi } from "vitest";
import { decodeJwt, decodeProtectedHeader, jwtVerify } from "jose";

vi.mock("server-only", () => ({}));

const { APPLY_SSO_AUDIENCE, APPLY_SSO_ISSUER, APPLY_SSO_TTL_SECONDS, applySiteOrigin, signApplySsoToken } = await import("./apply-sso");

const SECRET = "a".repeat(40);
const key = (s: string) => new TextEncoder().encode(s);

describe("apply-sso 토큰 (FN-A01a)", () => {
  it("같은 키 · iss · aud로만 검증된다", async () => {
    const token = await signApplySsoToken(SECRET);
    const { payload } = await jwtVerify(token, key(SECRET), { issuer: APPLY_SSO_ISSUER, audience: APPLY_SSO_AUDIENCE, algorithms: ["HS256"] });
    expect(payload.role).toBe("admin");
    await expect(jwtVerify(token, key("b".repeat(40)))).rejects.toThrow();
    await expect(jwtVerify(token, key(SECRET), { audience: "other" })).rejects.toThrow();
  });

  it("신청 사이트(Amplify)가 읽는 클레임과 만료 8시간을 갖는다", async () => {
    const token = await signApplySsoToken(SECRET);
    const p = decodeJwt(token);
    expect(decodeProtectedHeader(token).alg).toBe("HS256");
    expect(p.sub).toBeTruthy();
    expect(p["cognito:username"]).toBe(p.sub);
    expect(p.iat).toBeTypeOf("number");
    expect(p.exp! - p.iat!).toBe(APPLY_SSO_TTL_SECONDS);
    expect(p.jti).toBeTruthy();
  });

  it("로그인 요청을 받을 신청 사이트 origin은 apply_url의 https origin만", () => {
    expect(applySiteOrigin("https://d1uxffzku5enxk.cloudfront.net/")).toBe("https://d1uxffzku5enxk.cloudfront.net");
    expect(applySiteOrigin("https://apply.example.com/some/path?x=1#y")).toBe("https://apply.example.com");
    expect(applySiteOrigin("http://apply.example.com/")).toBeNull();
    expect(applySiteOrigin("javascript:alert(1)")).toBeNull();
    expect(applySiteOrigin("https://user:pw@apply.example.com/")).toBeNull();
    expect(applySiteOrigin("not a url")).toBeNull();
  });
});
