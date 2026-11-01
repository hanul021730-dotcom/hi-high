// /admin 보호 (Next 16: middleware.ts → proxy.ts). 1차 관문일 뿐, 각 액션 · 페이지는 requireAdmin()을 다시 부른다.
import { NextResponse, type NextRequest } from "next/server";
import { passwordVersionOf, SESSION_COOKIE, verifySession } from "@/lib/auth/session";

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname === "/admin/login") return NextResponse.next();
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const pv = await passwordVersionOf(process.env.ADMIN_PASSWORD_HASH_B64);
  const claims = await verifySession(token, process.env.SESSION_SECRET, pv);
  if (claims) return NextResponse.next();
  const login = new URL("/admin/login", request.url);
  login.searchParams.set("next", `${pathname}${search}`);
  return NextResponse.redirect(login);
}

export const config = { matcher: ["/admin/:path*"] };
