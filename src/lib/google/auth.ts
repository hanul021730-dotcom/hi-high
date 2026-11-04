import "server-only";
// 서비스 계정 액세스 토큰 (DSGN-03 §4.1). googleapis 패키지 대신 google-auth-library + fetch (ADR-10).
import { JWT } from "google-auth-library";
import { env } from "@/lib/env";

// drive.readonly = 사진 읽기, drive.file = 지원서 업로드 · 삭제(서비스 계정이 만든 파일만 접근, DSGN-03 §4.1 · ADR-13)
const SCOPES = ["https://www.googleapis.com/auth/spreadsheets", "https://www.googleapis.com/auth/drive.readonly", "https://www.googleapis.com/auth/drive.file"];

let client: JWT | undefined;

function jwt(): JWT {
  if (client) return client;
  const e = env();
  if (!e.GOOGLE_SA_CLIENT_EMAIL || !e.GOOGLE_SA_PRIVATE_KEY) throw new Error("서비스 계정 환경변수가 없어요");
  client = new JWT({ email: e.GOOGLE_SA_CLIENT_EMAIL, key: e.GOOGLE_SA_PRIVATE_KEY, scopes: SCOPES });
  return client;
}

/** 유효한 액세스 토큰. 만료 전까지 라이브러리가 메모리에서 재사용한다. */
export async function accessToken(): Promise<string> {
  const { token } = await jwt().getAccessToken();
  if (!token) throw new Error("구글 액세스 토큰을 받지 못했어요");
  return token;
}

export class UpstreamError extends Error {
  constructor(
    public readonly service: "sheets" | "drive" | "hihigh",
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "UpstreamError";
  }
}

// 429(분당 읽기 한도)는 빌드 때 여러 페이지가 동시에 시트를 읽으면 쉽게 걸린다 → 길게 물러섰다 다시(최대 4회, 합계 ≈ 25초)
const RETRY_DELAYS_MS = [1000, 2500, 6000, 15000];

/** Retry-After(초)가 오면 그 값을, 아니면 기본 간격을 쓴다. 60초를 넘기지 않는다. */
function retryDelay(res: Response, attempt: number): number {
  const header = Number(res.headers.get("retry-after"));
  const fallback = RETRY_DELAYS_MS[attempt] ?? 2000;
  return Number.isFinite(header) && header > 0 ? Math.min(header * 1000, 60_000) : fallback;
}

/** 인증 헤더를 붙인 fetch. 읽기(GET)는 429 · 5xx에서 최대 4회 재시도, 쓰기는 재시도하지 않는다. */
export async function googleFetch(service: "sheets" | "drive", url: string, init: RequestInit = {}): Promise<Response> {
  const token = await accessToken();
  const method = (init.method ?? "GET").toUpperCase();
  const attempts = method === "GET" ? RETRY_DELAYS_MS.length + 1 : 1;
  let last: Response | undefined;
  for (let i = 0; i < attempts; i++) {
    const res = await fetch(url, {
      ...init,
      headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}` },
      signal: init.signal ?? AbortSignal.timeout(8000),
    });
    if (res.ok) return res;
    last = res;
    if (!(res.status === 429 || res.status >= 500) || i === attempts - 1) break;
    await new Promise((r) => setTimeout(r, retryDelay(res, i)));
  }
  const body = last ? await last.text().catch(() => "") : "";
  throw new UpstreamError(service, last?.status ?? 0, `${service} ${method} ${last?.status}: ${body.slice(0, 300)}`);
}
