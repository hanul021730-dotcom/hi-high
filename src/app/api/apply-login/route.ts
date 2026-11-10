// FN-A01a 신청 사이트 임원진 로그인 (ADR-18). 화면 없음 — 신청 사이트 로그인 칸이 여기로 비밀번호를 보낸다.
// 신청 사이트 origin(Config.apply_url)에서 온 요청만 받는다(CORS). 비밀번호 확인은 운영진 로그인(FN-A01)과 같다: bcrypt + 약 1초 지연.
// 맞으면 8시간짜리 신청 사이트 토큰을 JSON으로 돌려준다. 하이하이 웹 쿠키(hh_admin)는 만들지 않는다.
import { z } from "zod";
import { applySiteOrigin, signApplySsoToken } from "@/lib/auth/apply-sso";
import { verifyPassword } from "@/lib/auth/password";
import { env, isAuthConfigured } from "@/lib/env";
import { getSiteConfig } from "@/lib/repo/config";

const BodySchema = z.object({ password: z.string().min(1).max(200) });

async function allowedOrigin(request: Request): Promise<string | null> {
  const origin = request.headers.get("origin");
  if (!origin) return null;
  const allowed = applySiteOrigin((await getSiteConfig()).apply_url);
  return allowed && origin === allowed ? allowed : null;
}

function corsHeaders(origin: string): HeadersInit {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
    "Cache-Control": "no-store",
  };
}

const reply = (status: number, body: object, headers: HeadersInit = { "Cache-Control": "no-store", Vary: "Origin" }) => Response.json(body, { status, headers });

export async function OPTIONS(request: Request) {
  const origin = await allowedOrigin(request);
  if (!origin) return new Response(null, { status: 403, headers: { Vary: "Origin" } });
  return new Response(null, { status: 204, headers: corsHeaders(origin) });
}

export async function POST(request: Request) {
  const origin = await allowedOrigin(request);
  if (!origin) return reply(403, { message: "허용되지 않은 주소입니다." });
  const headers = corsHeaders(origin);

  const secret = env().APPLY_SSO_SECRET;
  if (!secret || !isAuthConfigured()) return reply(503, { message: "로그인 설정이 아직 끝나지 않았습니다. 회장에게 알려 주세요." }, headers);

  const parsed = BodySchema.safeParse(await request.json().catch(() => null));
  await new Promise((r) => setTimeout(r, 1000)); // 무차별 대입 완화 (FN-A01과 같음)
  if (!parsed.success || !(await verifyPassword(parsed.data.password))) {
    return reply(401, { message: "비밀번호가 맞지 않습니다. 회장에게 확인해 주세요." }, headers);
  }
  return reply(200, { token: await signApplySsoToken(secret) }, headers);
}
