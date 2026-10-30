import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "개인정보 · 사진 게시 안내" };

export default function Privacy() {
  return <main><PageHeader eyebrow="PRIVACY" title="사진 게시 안내" description="하이하이 활동 기록에 관한 안내입니다."/><section className="container section compact privacy-copy"><h2>사진과 기록</h2><p>사이트에 공개되는 활동 사진과 후기는 운영진이 확인한 뒤 게시합니다. 사진 삭제나 비공개를 요청하려면 활동 링크와 함께 아래 이메일로 알려주세요.</p><p className="privacy-email">hihigh0909@naver.com</p><p>이 페이지의 안내는 실제 운영 정책이 확정되면 업데이트됩니다.</p></section></main>;
}
