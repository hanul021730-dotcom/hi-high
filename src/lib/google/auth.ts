import "server-only";
// 서비스 계정 액세스 토큰 (DSGN-03 §4.1). googleapis 패키지 대신 google-auth-library + fetch (ADR-10).
import { JWT } from "google-auth-library";
import { env } from "@/lib/env";

const SCOPES = ["https://www.googleapis.com/auth/spreadsheets", "https://www.googleapis.com/auth/drive.readonly"];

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

const RETRY_DELAYS_MS = [500, 1000, 2000];

/** 인증 헤더를 붙인 fetch. 읽기(GET)는 429 · 5xx에서 최대 3회 재시도, 쓰기는 재시도하지 않는다. */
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
    await new Promise((r) => setTimeout(r, RETRY_DELAYS_MS[i] ?? 2000));
  }
  const body = last ? await last.text().catch(() => "") : "";
  throw new UpstreamError(service, last?.status ?? 0, `${service} ${method} ${last?.status}: ${body.slice(0, 300)}`);
}
