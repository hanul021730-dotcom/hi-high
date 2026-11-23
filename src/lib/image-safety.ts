// FN-P14 · FN-A12 이미지 중계의 안전 장치 (SEC-02)
// 드라이브에서 받은 파일을 우리 주소(/api/img · /api/admin-img)로 내보낼 때, 브라우저가 "그림"으로만 다루는 형식만 통과시킨다.
// SVG는 그림 형식이지만 안에 스크립트를 담을 수 있어, 우리 주소에서 직접 열리면 사이트 권한으로 실행된다 — 통과시키지 않는다.

const RASTER_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif", "image/heic", "image/heif"]);

/** `image/jpeg; charset=…` 같은 값에서 형식만 꺼내 소문자로. */
function baseType(contentType: string | null | undefined): string {
  return (String(contentType ?? "").split(";")[0] ?? "").trim().toLowerCase();
}

/** 내보내도 되는 그림 형식인가(스크립트를 담을 수 없는 형식만). */
export function isSafeImageType(contentType: string | null | undefined): boolean {
  return RASTER_TYPES.has(baseType(contentType));
}

/** 이미지 응답에 붙이는 머리말: 형식을 바꿔 해석하지 못하게 하고, 직접 열려도 아무것도 실행 · 불러오지 못하게 한다. */
export const SAFE_IMAGE_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; sandbox",
} as const;
