// FN-P14 드라이브 이미지 중계. 허용 목록(공개 활동 폴더 · 배너 · 운영진 사진) 밖은 404.
import { fetchImageBytes, getFileMeta } from "@/lib/google/drive";
import { isAllowedImage } from "@/lib/repo/images";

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
  if (!meta || !meta.mimeType.startsWith("image/")) {
    console.warn("[api:img] denied: meta missing or not image", { fileId, mimeType: meta?.mimeType ?? null });
    return new Response(null, { status: 404 });
  }

  try {
    const image = await fetchImageBytes(meta, width);
    if (!image) return new Response(null, { status: 413 });
    return new Response(image.bytes, {
      status: 200,
      headers: {
        "Content-Type": image.contentType,
        "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
      },
    });
  } catch (error) {
    console.warn("[api:img] drive failed", { fileId, error: error instanceof Error ? error.message : error });
    return new Response(null, { status: 502 });
  }
}
