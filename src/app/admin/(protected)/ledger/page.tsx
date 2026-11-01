// SCR-A06 정산 장부 (FN-A10): 총무가 만든 모임통장 정산 프로그램을 운영진 화면 안에 띄운다. 데이터는 이 브라우저에만 저장된다.
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "정산 장부", robots: { index: false, follow: false } };

export default function AdminLedger() {
  return (
    <>
      <header className="admin-top">
        <div>
          <p className="eyebrow">HIHIGH ADMIN</p>
          <h1>정산 장부</h1>
        </div>
        <div className="admin-top-actions">
          <a className="status-pill" href="/admin/ledger/app" target="_blank" rel="noopener noreferrer">
            새 창에서 크게 열기 ↗
          </a>
        </div>
      </header>
      <div className="admin-content">
        <div className="admin-panel ledger-notes">
          <ul>
            <li>
              <b>저장 위치</b> 입력한 내역은 <b>지금 쓰는 브라우저</b>에만 남아요. 다른 기기나 다음 기수에 넘길 때는 프로그램 안의 <b>프로젝트 내보내기(JSON)</b>로 파일을 받아 자료함(인수인계)에 올려 두세요.
            </li>
            <li>
              <b>월말 공지</b> 검산이 맞으면 <b>공지문 복사</b> → <Link href="/admin/settings">사이트 설정</Link>의 월별 회비 내역에 붙여넣으면 회비 페이지에 공개돼요.
            </li>
            <li>
              <b>엑셀 불러오기 · 내보내기</b>는 인터넷 연결이 있어야 해요(엑셀 처리 라이브러리를 온라인에서 받아요).
            </li>
          </ul>
        </div>
        <div className="ledger-frame">
          <iframe src="/admin/ledger/app" title="모임통장 정산 프로그램" loading="lazy" />
        </div>
      </div>
    </>
  );
}
