import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { databaseConfigured, saveSiteData } from "@/lib/db";
import { sanitizeSiteData } from "@/lib/validate";
import { sameOrigin } from "@/lib/request";

export const runtime = "nodejs";

export async function PUT(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "허용되지 않은 요청입니다." }, { status: 403 });
  if (!(await isAdmin())) return NextResponse.json({ error: "운영진 인증이 필요합니다." }, { status: 401 });
  if (!databaseConfigured()) return NextResponse.json({ error: "데이터베이스 설정이 필요합니다." }, { status: 503 });
  try {
    const data = sanitizeSiteData(await request.json());
    if (!data.siteName) return NextResponse.json({ error: "동아리 이름을 입력해 주세요." }, { status: 400 });
    await saveSiteData(data);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "저장하지 못했습니다." }, { status: 400 });
  }
}
