// 운영진 설정 화면의 눌러서 여닫는 칸(<details>, 클라이언트 JS 없음). 사이트 설정(SCR-A03) · 모집 설정(SCR-A14)이 같이 쓴다.
// 접힌 채로도 제목 옆에 지금 값 한 줄(summary). 접힌 칸 안의 입력값도 바깥 <form>으로 그대로 함께 저장된다.
export function AdminFold({ id, title, summary, open, children }: { id?: string; title: string; summary?: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details id={id} className="admin-panel admin-fold" open={open}>
      <summary>
        <span className="admin-fold-head">
          <h2>{title}</h2>
          {summary && <small>{summary}</small>}
        </span>
        <span className="admin-fold-toggle" aria-hidden />
      </summary>
      <div className="admin-fold-body">{children}</div>
    </details>
  );
}
