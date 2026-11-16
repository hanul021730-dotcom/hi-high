// FN-C01a 아이폰 · 아이패드 홈 화면 아이콘 (BL-59). 꽉 채운 정사각형 — 모서리는 iOS가 둥글게 자른다.
import { renderAppIcon } from "@/lib/app-icon";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return renderAppIcon(180, { logo: 0.76 });
}
