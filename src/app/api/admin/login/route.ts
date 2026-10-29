import { NextResponse } from "next/server";
import { checkPassword, makeSession, passwordConfigured, sessionCookie } from "@/lib/auth";
import { sameOrigin } from "@/lib/request";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "허용되지 않은 요청입니다." }, { status: 403 });
  if (!passwordConfigured()) return NextResponse.json({ error: "운영진 비밀번호 설정이 필요합니다." }, { status: 503 });
  const body = await request.json().catch(() => ({}));
  if (!checkPassword(String(body.password ?? ""))) {
    return NextResponse.json({ error: "비밀번호가 맞지 않습니다." }, { status: 401 });
  }
  const response = NextResponse.json({ ok: true });
  const session = makeSession();
  response.cookies.set(sessionCookie, session.value, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: session.maxAge,
  });
  return response;
}
