import { NextResponse } from "next/server";
import { createApplication, databaseConfigured, getSiteData } from "@/lib/db";
import { sameOrigin } from "@/lib/request";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "허용되지 않은 요청입니다." }, { status: 403 });
  if (!databaseConfigured()) return NextResponse.json({ error: "신청 접수가 아직 준비되지 않았습니다." }, { status: 503 });
  const body = await request.json().catch(() => ({}));
  const activityId = String(body.activityId ?? "").slice(0, 80);
  const applicantName = String(body.applicantName ?? "").trim().slice(0, 80);
  const contact = String(body.contact ?? "").trim().slice(0, 120);
  const note = String(body.note ?? "").trim().slice(0, 1000);
  const data = await getSiteData();
  const activity = data.activities.find((item) => item.id === activityId && item.status === "open");
  if (!activity || !applicantName || !contact) return NextResponse.json({ error: "신청 정보를 확인해 주세요." }, { status: 400 });
  await createApplication({ activityId, activityTitle: activity.title, applicantName, contact, note });
  return NextResponse.json({ ok: true });
}
