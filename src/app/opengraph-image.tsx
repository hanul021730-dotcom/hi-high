// FN-C01 공통 레이아웃: 카카오톡 · SNS 공유 미리보기 이미지(BL-81). 그림은 lib/app-icon.tsx renderOgImage.
// 이 파일이 있으면 Next가 모든 페이지에 og:image를 붙인다(활동 상세처럼 페이지가 따로 정하면 그쪽이 우선).
import { renderOgImage } from "@/lib/app-icon";

export const alt = "하이하이 — 서울·수도권 대학생 연합 봉사&버킷 동아리";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return renderOgImage(size);
}
