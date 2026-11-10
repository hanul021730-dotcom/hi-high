"use client";
// SCR-A07 지원자 삭제 확인 팝업 (BL-55): [삭제]를 누르면 화면 가운데 확인 창이 뜨고, 그 안의 [삭제]를 눌러야 서버 액션이 실행된다.
// 브라우저 기본 confirm 대신 <dialog>를 써서 이름 · 되돌릴 수 없다는 경고 · 드라이브 사본 안내를 함께 보여 준다. Esc · [취소]로 닫힌다.
import { useRef } from "react";

type Props = {
  action: (formData: FormData) => Promise<void>;
  id: string;
  name: string;
  term: string;
  statusFilter: string;
  hasDriveCopy: boolean;
};

export function DeleteApplicantButton({ action, id, name, term, statusFilter, hasDriveCopy }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = `delete-title-${id}`;
  return (
    <>
      <button type="button" className="resource-pill resource-pill-quiet" onClick={() => dialog.current?.showModal()} aria-label={`${name} 지원자 삭제`}>
        삭제
      </button>
      <dialog ref={dialog} className="admin-confirm" aria-labelledby={title}>
        <form action={action}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="term" value={term} />
          <input type="hidden" name="status_filter" value={statusFilter} />
          <p className="admin-confirm-icon" aria-hidden>
            !
          </p>
          <h2 id={title}>정말 삭제할까요?</h2>
          <p>
            <b>{name || "이 지원자"}</b>의 지원서 파일과 시트 기록(이름 · 연락처 · 상태 · 메모)이 지워져요. <b>되돌릴 수 없어요.</b>
          </p>
          {hasDriveCopy && <p className="muted">드라이브에 복사해 둔 사본은 남아요. 필요하면 드라이브에서 직접 지워 주세요.</p>}
          <div className="admin-confirm-actions">
            <button type="button" className="button button-white" onClick={() => dialog.current?.close()} autoFocus>
              취소
            </button>
            <button type="submit" className="button admin-danger-button">
              삭제
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
