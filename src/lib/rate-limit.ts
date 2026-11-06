// 인증 없는 쓰기(모집 알림 · 한마디)의 봇 방지 (ADR-15 ③): IP별 슬라이딩 윈도 카운터.
// 서버 메모리에만 두고 어디에도 저장하지 않는다. 인스턴스가 바뀌면 초기화된다(의도된 한계).

export type RateLimiter = {
  /** 허용되면 true(이번 요청을 기록), 한도를 넘으면 false. */
  hit(key: string, now?: number): boolean;
};

export function createRateLimiter(opts: { windowMs: number; max: number; maxKeys?: number }): RateLimiter {
  const buckets = new Map<string, number[]>();
  const maxKeys = opts.maxKeys ?? 5000;
  return {
    hit(key, now = Date.now()) {
      const recent = (buckets.get(key) ?? []).filter((t) => now - t < opts.windowMs);
      if (recent.length >= opts.max) {
        buckets.set(key, recent);
        return false;
      }
      recent.push(now);
      buckets.set(key, recent);
      if (buckets.size > maxKeys) {
        for (const [k, v] of buckets) if (!v.some((t) => now - t < opts.windowMs)) buckets.delete(k);
      }
      return true;
    },
  };
}

/** 프록시 뒤의 요청자 IP (x-forwarded-for 첫 값). 식별용으로만 쓰고 저장하지 않는다. */
export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip")?.trim() || "unknown";
}
