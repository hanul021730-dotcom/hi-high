// FN-C01a 웹앱 정보 (BL-59): 휴대폰에서 "홈 화면에 추가"하면 하이하이 아이콘이 생기고 주소창 없이 열린다.
// 오프라인 열기 · 푸시 알림(서비스 워커)은 범위 밖(서비스기획서 4.2) — 넣지 않는다.
import type { MetadataRoute } from "next";
import { ICON_COLORS } from "@/lib/app-icon";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "하이하이 | 함께하는 봉사 동아리",
    short_name: "하이하이",
    description: "서로의 하루에 좋은 일을 더하는 봉사 동아리 하이하이",
    lang: "ko",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: ICON_COLORS.paper,
    theme_color: ICON_COLORS.capBg,
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      // 손 로고가 가운데 안전 영역 안에 있어 안드로이드가 동그랗게 잘라도 된다
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
