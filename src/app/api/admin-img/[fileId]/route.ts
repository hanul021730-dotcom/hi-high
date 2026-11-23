// FN-A12 운영진 편집 화면의 사진 미리보기. 공개 전 활동 사진도 보이되, 로그인한 운영진에게만 · 캐시 없이.
// 공개 사진 중계(/api/img)는 CDN에 캐시되므로 검수 전 사진을 그쪽으로 보내지 않는다.
import { isAdmin } from "@/lib/auth/require-admin";
import { fetchImageBytes, getFileMeta } from "@/lib/google/drive";
import { getParents } from "@/lib/repo/images";
import { isActivityFolderFile } from "@/lib/repo/uploads";
import { isSheetsConfigured } from "@/lib/env";
import { isSafeImageType, SAFE_IMAGE_HEADERS } from "@/lib/image-safety";

const FILE_ID_RE = /^[A-Za-z0-9_-]{20,80}$/;
const PRIVATE = { "Cache-Control": "private, no-store" };

export async function GET(_request: Request, { params }: { params: Promise<{ fileId: string }> }) {
  const { fileId } = await params;
  if (!(await isAdmin())) return new Response(null, { status: 401, headers: PRIVATE });
  if (!FILE_ID_RE.test(fileId) || !isSheetsConfigured()) return new Response(null, { status: 404, headers: PRIVATE });
  if (!(await isActivityFolderFile(await getParents(fileId)))) return new Response(null, { status: 404, headers: PRIVATE });
  const meta = await getFileMeta(fileId);
  // SEC-02: 스크립트를 담을 수 있는 형식(SVG)은 내보내지 않는다 — 운영진이 로그인한 채로 여는 주소라 더 조심한다
  if (!meta || !isSafeImageType(meta.mimeType)) return new Response(null, { status: 404, headers: PRIVATE });
  try {
    const image = await fetchImageBytes(meta, 400);
    if (!image) return new Response(null, { status: 413, headers: PRIVATE });
    if (!isSafeImageType(image.contentType)) return new Response(null, { status: 404, headers: PRIVATE });
    return new Response(image.bytes, { status: 200, headers: { ...PRIVATE, ...SAFE_IMAGE_HEADERS, "Content-Type": image.contentType } });
  } catch (error) {
    console.warn("[api:admin-img] drive failed", { fileId, error: error instanceof Error ? error.message : error });
    return new Response(null, { status: 502, headers: PRIVATE });
  }
}
