import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { databaseConfigured, saveActivityThumbnail } from "@/lib/db";
import { sameOrigin } from "@/lib/request";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "허용되지 않은 요청입니다." }, { status: 403 });
  if (!(await isAdmin())) return NextResponse.json({ error: "운영진 인증이 필요합니다." }, { status: 401 });
  if (!databaseConfigured()) return NextResponse.json({ error: "데이터베이스 설정이 필요합니다." }, { status: 503 });
  if (Number(request.headers.get("content-length") || 0) > 2_200_000) return NextResponse.json({ error: "이미지는 2MB 이하로 올려 주세요." }, { status: 413 });
  try {
    const form = await request.formData();
    const staffId = form.get("staffId");
    const file = form.get("image");
    if (typeof staffId !== "string" || !/^[a-zA-Z0-9_-]{1,74}$/.test(staffId) || !(file instanceof File)) return NextResponse.json({ error: "임원진과 이미지를 확인해 주세요." }, { status: 400 });
    if (file.size < 1 || file.size > 2_000_000) return NextResponse.json({ error: "이미지는 2MB 이하로 올려 주세요." }, { status: 413 });
    const bytes = new Uint8Array(await file.arrayBuffer());
    const contentType = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? "image/jpeg"
      : [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte) ? "image/png"
      : new TextDecoder().decode(bytes.subarray(0, 4)) === "RIFF" && new TextDecoder().decode(bytes.subarray(8, 12)) === "WEBP" ? "image/webp" : null;
    if (!contentType) return NextResponse.json({ error: "JPG, PNG, WebP 이미지로 올려 주세요." }, { status: 400 });
    await saveActivityThumbnail(`staff-${staffId}`, contentType, bytes);
    return NextResponse.json({ imageUrl: `/api/staff-media/${staffId}` });
  } catch {
    return NextResponse.json({ error: "사진을 저장하지 못했습니다." }, { status: 500 });
  }
}
