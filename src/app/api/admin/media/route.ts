import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { databaseConfigured, saveActivityThumbnail } from "@/lib/db";
import { sameOrigin } from "@/lib/request";

export const runtime = "nodejs";

function detectedType(bytes: Uint8Array) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)) return "image/png";
  if (bytes.length >= 12 && new TextDecoder().decode(bytes.subarray(0, 4)) === "RIFF" && new TextDecoder().decode(bytes.subarray(8, 12)) === "WEBP") return "image/webp";
  return null;
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "허용되지 않은 요청입니다." }, { status: 403 });
  if (!(await isAdmin())) return NextResponse.json({ error: "운영진 인증이 필요합니다." }, { status: 401 });
  if (!databaseConfigured()) return NextResponse.json({ error: "데이터베이스 설정이 필요합니다." }, { status: 503 });
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 2_200_000) return NextResponse.json({ error: "이미지는 2MB 이하로 올려 주세요." }, { status: 413 });
  try {
    const form = await request.formData();
    const activityId = form.get("activityId");
    const file = form.get("image");
    if (typeof activityId !== "string" || !/^[a-zA-Z0-9_-]{1,80}$/.test(activityId) || !(file instanceof File)) {
      return NextResponse.json({ error: "활동과 이미지를 확인해 주세요." }, { status: 400 });
    }
    if (file.size < 1 || file.size > 2_000_000) return NextResponse.json({ error: "이미지는 2MB 이하로 올려 주세요." }, { status: 413 });
    const bytes = new Uint8Array(await file.arrayBuffer());
    const contentType = detectedType(bytes);
    if (!contentType) return NextResponse.json({ error: "JPG, PNG, WebP 이미지로 올려 주세요." }, { status: 400 });
    await saveActivityThumbnail(activityId, contentType, bytes);
    return NextResponse.json({ thumbnailUrl: `/api/media/${activityId}` });
  } catch {
    return NextResponse.json({ error: "이미지를 저장하지 못했습니다. 데이터베이스 설정을 확인해 주세요." }, { status: 500 });
  }
}
