// SCR-A06 정산 장부 (FN-A10): 총무가 만든 모임통장 정산 프로그램을 운영진 화면 안에 띄운다. 데이터는 이 브라우저에만 저장된다.
import type { Metadata } from "next";
import { LedgerFrame } from "@/components/admin/ledger-frame";
// BL-69: 위 안내를 3단계(다운로드 → 불러오기 → 묶기 · 공지문)로, 새 창 버튼 강조, 드래그 자동 스크롤은 프로그램 파일 쪽.
// BL-55: 프로그램 위 [크게 보기](화면 전체) · [새 창에서 열기] 버튼

export const metadata: Metadata = { title: "정산 장부", robots: { index: false, follow: false } };

export default function AdminLedger() {
  return (
    <>
      {/* BL-83: 폰에서는 이 제목 줄을 숨긴다(화면 이름은 맨 위 메뉴 막대에 있다) */}
      <header className="admin-top admin-top-desk">
        <div>
          <p className="eyebrow">HIHIGH ADMIN</p>
          <h1>정산 장부</h1>
        </div>
      </header>
      <div className="admin-content">
        <ol className="admin-panel ledger-steps">
          <li>
            <b>1</b>
            <p>
              총무가 <strong>카카오뱅크 앱</strong>에서 모임통장 입출금 내역을 내려받아요. <small>엑셀 파일이 이메일로 와요.</small>
            </p>
          </li>
          <li>
            <b>2</b>
            <p>
              아래 프로그램에서 <strong>[내역 불러오기]</strong>를 누르고 그 파일을 올려요.
            </p>
          </li>
          <li>
            <b>3</b>
            <p>
              내역을 골라 <strong>[회비]</strong> · <strong>[퉁치기]</strong>로 묶어요. <strong>[?]</strong> 버튼을 누르면 두 기능의 설명이 나와요. 끝나면 <strong>공지문을 복사</strong>해서 그대로 붙여 넣으면 완성이에요.
            </p>
          </li>
        </ol>
        <p className="ledger-save-note">
          입력한 내역은 지금 쓰는 브라우저에만 남아요. 기기를 바꾸거나 다음 기수에 넘길 때는 프로그램 안의 <b>프로젝트 내보내기(JSON)</b> 파일을 자료함에 올려 두세요.
        </p>
        <LedgerFrame src="/admin/ledger/app" title="모임통장 정산 프로그램" />
      </div>
    </>
  );
}
