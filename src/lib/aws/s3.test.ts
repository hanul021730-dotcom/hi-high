// 서명된 주소의 모양만 확인한다(네트워크 없음). 실제 업로드 · 거절 동작은 dev 버킷 테스트(TC-24)에서 본다.
import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

let s3: typeof import("./s3");

beforeAll(async () => {
  process.env.RECRUIT_S3_BUCKET = "hihigh-recruit-test";
  process.env.RECRUIT_S3_REGION = "ap-northeast-2";
  process.env.RECRUIT_S3_ACCESS_KEY_ID = "AKIAEXAMPLEEXAMPLE00";
  process.env.RECRUIT_S3_SECRET_ACCESS_KEY = "x".repeat(40);
  process.env.SESSION_SECRET = "s".repeat(40);
  s3 = await import("./s3");
});

describe("presignUpload", () => {
  it("크기(Content-Length)가 서명에 들어가고, 브라우저가 못 맞추는 체크섬 값은 넣지 않는다", async () => {
    const { url, headers } = await s3.presignUpload({ key: "dev/13기/13_홍길동_5678_a1b2c3d4.pdf", contentType: "application/pdf", size: 12345 });
    const u = new URL(url);
    expect(u.protocol).toBe("https:");
    expect(u.host).toBe("hihigh-recruit-test.s3.ap-northeast-2.amazonaws.com");
    expect(decodeURIComponent(u.pathname)).toBe("/dev/13기/13_홍길동_5678_a1b2c3d4.pdf");
    expect(u.searchParams.get("X-Amz-SignedHeaders")?.split(";")).toContain("content-length");
    expect(u.searchParams.get("X-Amz-Expires")).toBe(String(s3.UPLOAD_URL_TTL_SECONDS));
    expect([...u.searchParams.keys()].some((k) => k.toLowerCase().startsWith("x-amz-checksum"))).toBe(false);
    expect(headers).toEqual({ "Content-Type": "application/pdf" });
  });
  it("형식을 모르면 octet-stream으로 올리게 한다", async () => {
    const { headers } = await s3.presignUpload({ key: "dev/13기/a.hwp", contentType: "", size: 10 });
    expect(headers["Content-Type"]).toBe("application/octet-stream");
  });
});

describe("presignDownload", () => {
  it("5분짜리, 브라우저에서 열리지 않고 내려받아지게(attachment)", async () => {
    const u = new URL(await s3.presignDownload("dev/13기/13_홍길동_5678_a1b2c3d4.pdf", "13_홍길동_5678_a1b2c3d4.pdf"));
    expect(u.searchParams.get("X-Amz-Expires")).toBe(String(s3.DOWNLOAD_URL_TTL_SECONDS));
    expect(u.searchParams.get("response-content-disposition")).toMatch(/^attachment; filename="13___5678_a1b2c3d4\.pdf"; filename\*=UTF-8''13_%ED%99%8D/);
    expect(u.searchParams.get("response-content-type")).toBe("application/octet-stream");
  });
});
