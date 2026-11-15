// SCR-C03 개인정보 · 사진 게시 안내 (02_설계/05_보안_개인정보정책서.md 6장 원문)
import type { Metadata } from "next";
import { PageHeader } from "@/components/common";
import { getSiteConfig } from "@/lib/repo/config";

export const metadata: Metadata = { title: "개인정보 · 사진 게시 안내", description: "하이하이 사이트가 다루는 개인정보와 사진 게시 기준을 안내해요." };

export default async function Privacy() {
  const config = await getSiteConfig();
  const contact = config.contact_email || "운영진";
  return (
    <main>
      <PageHeader eyebrow="Privacy" title="개인정보 · 사진 게시 안내" />
      <section className="container section compact privacy">
        <ol>
          <li>
            <strong>게시하는 정보</strong>: 활동 사진 · 후기 · 작성자 이름, 운영진의 이름 · 직책 · 사진 · 한 줄 소개, 월별 회비 수입 · 지출 · 잔액.
          </li>
          <li>
            <strong>게시하지 않는 정보</strong>: 학번 · 연락처 · 계좌 · 지원서 · 장부 상세. 모집 기간에 지원서 제출 폼으로 받는 이름 · 연락처 · 지원서 파일은 선발 목적으로만 운영진이 보관하며 사이트에 게시하지 않고, 모집 종료 후 30일 안에 삭제합니다(합격자 파일은 입부 처리 후 삭제).
          </li>
          <li>
            <strong>사진 게시 동의</strong>: 활동 사진은 게시에 동의한 부원의 모습만 공개하며, 동의하지 않은 부원 · 미성년자 · 외부 기관 인원은 가림 처리합니다.
          </li>
          <li>
            <strong>삭제 요청</strong>: 본인이 나온 사진이나 글의 삭제를 원하면 {contact} 또는 운영진에게 알려 주세요. <strong>24시간 안에 비공개</strong>로 바꾸고, 7일 안에 파일을 처리한 뒤 답장드립니다. 탈퇴 후에도 요청할 수 있습니다.
          </li>
          <li>
            <strong>모집 알림(카카오톡 채널)</strong>: 다음 모집 소식은 하이하이 카카오톡 채널로 알려 드립니다. 모집 페이지의 버튼은 카카오톡 채널로 이동만 하며, 이 사이트는 알림을 위해 이메일이나 전화번호를 따로 받지 않습니다. 채널을 추가하면 모집 시작 등 안내 메시지를 받을 수 있고, 받고 싶지 않으면 카카오톡에서 채널을 차단하면 됩니다. 지원서 제출 때 받는 정보(2번)와는 별개입니다.
          </li>
          <li>
            <strong>방문 통계</strong>: 쿠키 없이 페이지 방문 수만 집계합니다.
          </li>
          <li>
            <strong>문의</strong>: {config.contact_email ? <a href={`mailto:${config.contact_email}`}>{config.contact_email}</a> : "운영진"}
          </li>
        </ol>
      </section>
    </main>
  );
}
