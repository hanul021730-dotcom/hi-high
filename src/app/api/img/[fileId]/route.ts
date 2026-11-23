// FN-P14 드라이브 이미지 중계. 허용 목록(공개 활동 폴더 · 배너 · 운영진 사진) 밖은 404.
// SEC-02: 스크립트를 담을 수 있는 형식(SVG)은 내보내지 않고, 응답에 nosniff · CSP sandbox를 붙인다.
import { fetchImageBytes, getFileMeta } from "@/lib/google/drive";
import { isAllowedImage } from "@/lib/repo/images";
import { isSafeImageType, SAFE_IMAGE_HEADERS } from "@/lib/image-safety";

const WIDTHS = new Set([400, 800, 1200, 1600]);

export async function GET(request: Request, { params }: { params: Promise<{ fileId: string }> }) {
  const { fileId } = await params;
  const w = Number(new URL(request.url).searchParams.get("w"));
  const width = WIDTHS.has(w) ? w : 800;

  if (!(await isAllowedImage(fileId))) {
    console.warn("[api:img] denied: not in an allowed folder", { fileId });
    return new Response(null, { status: 404 });
  }
  const meta = await getFileMeta(fileId);
  if (!meta || !isSafeImageType(meta.mimeType)) {
    console.warn("[api:img] denied: meta missing or not a safe image type", { fileId, mimeType: meta?.mimeType ?? null });
    return new Response(null, { status: 404 });
  }

  try {
    const image = await fetchImageBytes(meta, width);
    if (!image) return new Response(null, { status: 413 });
    // 드라이브가 돌려준 실제 형식도 다시 본다(파일 정보와 다를 수 있다)
    if (!isSafeImageType(image.contentType)) {
      console.warn("[api:img] denied: unsafe content type from drive", { fileId, contentType: image.contentType });
      return new Response(null, { status: 404 });
    }
    return new Response(image.bytes, {
      status: 200,
      headers: {
        ...SAFE_IMAGE_HEADERS,
        "Content-Type": image.contentType,
        "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
      },
    });
  } catch (error) {
    console.warn("[api:img] drive failed", { fileId, error: error instanceof Error ? error.message : error });
    return new Response(null, { status: 502 });
  }
}
