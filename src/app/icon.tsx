// FN-C01a 파비콘 · 웹앱 아이콘 (BL-59). 연두 그라데이션 바탕 + 손 로고 — 그림은 lib/app-icon.tsx.
// tab: 브라우저 탭 · 즐겨찾기(작아서 손을 크게, 모서리 둥글게). 192 · 512: 웹앱(manifest.ts)에서 쓰는 큰 아이콘.
import { renderAppIcon } from "@/lib/app-icon";

export const contentType = "image/png";

export function generateImageMetadata() {
  return [
    { id: "tab", size: { width: 48, height: 48 }, contentType },
    { id: "192", size: { width: 192, height: 192 }, contentType },
    { id: "512", size: { width: 512, height: 512 }, contentType },
  ];
}

export default async function Icon({ id }: { id: Promise<string | number> }) {
  const key = String(await id);
  if (key === "tab") return renderAppIcon(48, { logo: 0.92, rounded: true });
  return renderAppIcon(key === "192" ? 192 : 512);
}
