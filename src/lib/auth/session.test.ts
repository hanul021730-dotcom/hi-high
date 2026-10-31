import { describe, expect, it } from "vitest";
import { decodeHash, passwordVersionOf, safeNextPath, signSession, verifySession } from "./session";

const SECRET = "0123456789abcdef0123456789abcdef-test-secret";
// bcrypt 해시 모양의 문자열 (검증 대상은 해시 자체가 아니라 서명 · pv 로직)
const HASH_B64 = Buffer.from("$2a$12$abcdefghijklmnopqrstuuABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789", "utf8").toString("base64");

describe("session", () => {
  it("서명한 쿠키는 같은 비밀 · 같은 pv로만 통과한다", async () => {
    const pv = await passwordVersionOf(HASH_B64);
    const token = await signSession(SECRET, { role: "admin", pv });
    expect(await verifySession(token, SECRET, pv)).toEqual({ role: "admin", pv });
    expect(await verifySession(token, "x".repeat(40), pv)).toBeNull();
    expect(await verifySession(token, SECRET, "otherpv00000")).toBeNull();
    expect(await verifySession(undefined, SECRET, pv)).toBeNull();
  });

  it("비밀번호(해시)가 바뀌면 pv가 바뀐다", async () => {
    const other = Buffer.from("$2a$12$zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz", "utf8").toString("base64");
    expect(await passwordVersionOf(HASH_B64)).not.toBe(await passwordVersionOf(other));
    expect((await passwordVersionOf(HASH_B64)).length).toBe(12);
  });

  it("해시 형식이 아니면 null", () => {
    expect(decodeHash(Buffer.from("plain-password").toString("base64"))).toBeNull();
    expect(decodeHash(undefined)).toBeNull();
    expect(decodeHash(HASH_B64)?.startsWith("$2a$")).toBe(true);
  });

  it("로그인 후 경로는 /admin 아래만", () => {
    expect(safeNextPath("/admin/settings")).toBe("/admin/settings");
    expect(safeNextPath("/admin/activities?tab=published")).toBe("/admin/activities?tab=published");
    expect(safeNextPath("https://evil.example/admin")).toBe("/admin/activities");
    expect(safeNextPath("//evil.example")).toBe("/admin/activities");
    expect(safeNextPath("/admin/login")).toBe("/admin/activities");
    expect(safeNextPath(undefined)).toBe("/admin/activities");
  });
});
