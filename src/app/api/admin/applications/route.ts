import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { databaseConfigured, getApplications, setApplicationStatus } from "@/lib/db";
import { sameOrigin } from "@/lib/request";

export const runtime = "nodejs";

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "운영진 인증이 필요합니다." }, { status: 401 });
  if (!databaseConfigured()) return NextResponse.json({ applications: [] });
  return NextResponse.json({ applications: await getApplications() });
}

export async function PATCH(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "허용되지 않은 요청입니다." }, { status: 403 });
  if (!(await isAdmin())) return NextResponse.json({ error: "운영진 인증이 필요합니다." }, { status: 401 });
  if (!databaseConfigured()) return NextResponse.json({ error: "데이터베이스 설정이 필요합니다." }, { status: 503 });
  const body = await request.json().catch(() => ({}));
  const id = Number(body.id);
  const status = body.status;
  if (!Number.isSafeInteger(id) || id < 1 || !["pending", "approved", "rejected"].includes(status)) {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }
  const found = await setApplicationStatus(id, status);
  return NextResponse.json({ ok: found }, { status: found ? 200 : 404 });
}
