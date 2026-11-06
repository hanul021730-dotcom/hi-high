import { describe, expect, it } from "vitest";
import { createRateLimiter } from "./rate-limit";

describe("createRateLimiter", () => {
  it("창 안에서 max건까지만 허용한다", () => {
    const limiter = createRateLimiter({ windowMs: 10 * 60_000, max: 5 });
    const t = 1_000_000;
    for (let i = 0; i < 5; i++) expect(limiter.hit("ip-a", t + i)).toBe(true);
    expect(limiter.hit("ip-a", t + 10)).toBe(false);
    expect(limiter.hit("ip-b", t + 10)).toBe(true);
  });

  it("창이 지나면 다시 허용한다", () => {
    const limiter = createRateLimiter({ windowMs: 1000, max: 1 });
    expect(limiter.hit("ip", 0)).toBe(true);
    expect(limiter.hit("ip", 500)).toBe(false);
    expect(limiter.hit("ip", 1001)).toBe(true);
  });
});
