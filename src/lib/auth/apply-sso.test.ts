import { describe, expect, it, vi } from "vitest";
import { decodeJwt, decodeProtectedHeader, jwtVerify } from "jose";

vi.mock("server-only", () => ({}));

const { APPLY_SSO_AUDIENCE, APPLY_SSO_ISSUER, APPLY_SSO_TTL_SECONDS, applySiteOrigin, signApplyReaderToken, signApplySsoToken } = await import("./apply-sso");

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

  it("일정 읽기 토큰은 10분 칸 안에서 같은 값, 칸이 바뀌면 다른 값 (BL-53)", async () => {
    const a = await signApplyReaderToken(SECRET, 1_800_000_010);
    const b = await signApplyReaderToken(SECRET, 1_800_000_590);
    const c = await signApplyReaderToken(SECRET, 1_800_000_610);
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    const p = decodeJwt(a);
    expect(p.role).toBe("admin");
    expect(p.aud).toBe(APPLY_SSO_AUDIENCE);
    expect(p.exp! - p.iat!).toBe(3600);
    expect(p.iat! % 600).toBe(0);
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
