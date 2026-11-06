import { beforeAll, describe, expect, it, vi } from "vitest";
import { signSession } from "./auth/session";

vi.mock("server-only", () => ({}));

const SECRET = "t".repeat(40);
let ticket: typeof import("./recruit-ticket");

beforeAll(async () => {
  process.env.SESSION_SECRET = SECRET;
  ticket = await import("./recruit-ticket");
});

const sample = { term: "13", name: "홍길동", contact: "010-1234-5678", key: "dev/13기/13_홍길동_5678_a1b2c3d4.pdf", size: 12345 };

describe("지원서 접수표", () => {
  it("서명한 내용을 그대로 돌려준다", async () => {
    expect(await ticket.verifyTicket(await ticket.signTicket(sample))).toEqual(sample);
  });
  it("고친 접수표 · 엉뚱한 값은 거절한다", async () => {
    const token = await ticket.signTicket(sample);
    const [h, p, s] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(p!, "base64url").toString()), contact: "010-9999-9999" })).toString("base64url");
    expect(await ticket.verifyTicket(`${h}.${forged}.${s}`)).toBeNull();
    expect(await ticket.verifyTicket("")).toBeNull();
    expect(await ticket.verifyTicket(undefined)).toBeNull();
    expect(await ticket.verifyTicket(12345)).toBeNull();
  });
  it("운영진 세션 쿠키는 접수표로 쓸 수 없다(키 · 용도가 다르다)", async () => {
    expect(await ticket.verifyTicket(await signSession(SECRET, { role: "admin", pv: "abcdef123456" }))).toBeNull();
  });
});
