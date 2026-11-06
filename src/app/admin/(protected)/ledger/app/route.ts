// FN-A10 정산 장부: 모임통장 정산 프로그램(단일 HTML)을 운영진에게만 서빙한다. 라우트 핸들러에는 layout 보호가 없으므로 직접 확인.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { isAdmin } from "@/lib/auth/require-admin";

const FILE = path.join(process.cwd(), "private", "settle", "moim-settle.html");

export async function GET(): Promise<Response> {
  if (!(await isAdmin())) return new Response(null, { status: 404 });
  const html = await readFile(FILE, "utf8");
  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Frame-Options": "SAMEORIGIN",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
