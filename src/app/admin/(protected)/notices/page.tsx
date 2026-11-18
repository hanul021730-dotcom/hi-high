// SCR-A10 공지사항 관리 (FN-A14): 공지 글쓰기 · 수정 · 내리기. 저장은 Notices 시트 탭(지우지 않고 hidden).
// BL-73: 게시판 꺼짐 안내를 본문 맨 위 한 줄 띠로(제목 · 설명 · 켜러 가기 버튼), 다른 알림과 같은 여백.
// BL-55: [목록 · 수정] · [글쓰기] 탭(?view=new). 게시판이 꺼져 있으면 글쓰기 탭 없이 보관 목록만
// 설정 notices_on이 꺼져 있으면 글쓰기를 숨기고 지금까지의 글만 보여 준다(보관). 클라이언트 JS 없이 <form action>.
import type { Metadata } from "next";
import Link from "next/link";
import { AdminViewTabs, pickView } from "@/components/admin/view-tabs";
import { isSheetsConfigured } from "@/lib/env";
import { formatDotDate, toExcerpt } from "@/lib/format";
import { getSheetGid, sheetUrl } from "@/lib/google/sheets";
import { getSiteConfig } from "@/lib/repo/config";
import { listNoticesForAdmin } from "@/lib/repo/notices";
import { NOTICE_TAB, type Notice } from "@/lib/schemas/notice";
import { saveNoticeFormAction, setNoticeHiddenFormAction } from "./actions";

export const metadata: Metadata = { title: "공지사항 관리", robots: { index: false, follow: false } };

function Fields({ notice }: { notice?: Notice }) {
  return (
    <>
      <label>
        제목 (80자)
        <input name="title" required maxLength={80} defaultValue={notice?.title ?? ""} placeholder="예: 12월 종강총회 안내" />
      </label>
      <label>
        내용 (4000자 · 빈 줄로 문단 구분 · https 주소와 /schedule 같은 사이트 경로는 링크가 돼요)
        <textarea name="body" required rows={notice ? 10 : 8} maxLength={4000} defaultValue={notice?.body ?? ""} />
      </label>
      <label className="checkbox-label">
        <input type="checkbox" name="pinned" defaultChecked={notice?.pinned ?? false} /> 목록 맨 위에 고정
      </label>
    </>
  );
}

export default async function AdminNotices({ searchParams }: { searchParams: Promise<{ msg?: string; error?: string; view?: string }> }) {
  const [config, list, sp] = await Promise.all([
    getSiteConfig(),
    listNoticesForAdmin().catch((error: unknown) => {
      console.warn("[admin:notices] list failed", error instanceof Error ? error.message : error);
      return null;
    }),
    searchParams,
  ]);
  const on = config.notices_on;
  const items = list?.items ?? [];
  const sheets = isSheetsConfigured();
  const sheetLink = sheets && list && !list.missing ? sheetUrl(await getSheetGid(NOTICE_TAB).catch(() => null)) : null;
  const shown = items.filter((n) => !n.hidden).length;
  const view = on ? pickView(sp.view, ["list", "new"] as const) : "list";

  return (
    <>
      <header className="admin-top">
        <div>
          <p className="eyebrow">HIHIGH ADMIN</p>
          <h1>공지사항</h1>
        </div>
        <div className="admin-top-actions">
          {on && (
            <a className="status-pill" href="/notices" target="_blank" rel="noopener noreferrer">
              공개 화면 보기
            </a>
          )}
          {sheetLink && (
            <a className="status-pill" href={sheetLink} target="_blank" rel="noopener noreferrer">
              시트에서 열기
            </a>
          )}
        </div>
      </header>
      {sp.msg && (
        <div className="admin-message" role="status">
          {sp.msg}
        </div>
      )}
      {sp.error && (
        <div className="admin-alert" role="alert">
          {sp.error}
        </div>
      )}
      <div className="admin-content">
        {!on && (
          <div className="admin-off-note" role="note">
            <strong>공지사항 게시판이 꺼져 있어요</strong>
            <span>메뉴와 공개 화면에는 보이지 않고, 지금까지 쓴 글은 아래에 그대로 보관돼 있어요.</span>
            <Link href="/admin/settings#set-links" className="button button-white">
              사이트 설정에서 켜기 →
            </Link>
          </div>
        )}
        {!sheets && (
          <div className="admin-alert" role="note">
            지금은 예시 데이터라 글쓰기 · 수정이 저장되지 않아요. 시트를 연결하면 Notices 탭에 저장돼요.
          </div>
        )}
        {!list && (
          <div className="admin-alert" role="alert">
            시트에서 글을 읽지 못했어요. 잠시 후 새로고침해 주세요.
          </div>
        )}
        {on && list?.missing && (
          <div className="admin-message" role="note">
            시트에 아직 {NOTICE_TAB} 탭이 없어요. 첫 글을 올리면 탭이 자동으로 만들어져요.
          </div>
        )}

        {on && (
          <AdminViewTabs
            base="/admin/notices"
            current={view}
            tabs={[
              { key: "list", label: "목록 · 수정", count: items.length },
              { key: "new", label: "글쓰기" },
            ]}
          />
        )}

        {on && view === "new" && (
          <section className="admin-panel">
            <h2>글쓰기</h2>
            <p className="muted">올리면 커뮤니티 → 공지사항에 바로 보여요. 사진은 넣을 수 없고 글만 올라가요. 이름 · 연락처 같은 개인정보는 적지 않아요.</p>
            <form action={saveNoticeFormAction} className="resource-form resource-add">
              <Fields />
              <div className="resource-form-actions">
                <button className="button button-dark" type="submit">
                  올리기
                </button>
              </div>
            </form>
          </section>
        )}

        {view === "list" && (
        <section className="admin-panel">
          <h2>
            {on ? "올린 글" : "보관된 글"}{" "}
            <span className="muted">
              {items.length}개{on ? ` · 공개 ${shown}개` : ""}
            </span>
          </h2>
          {items.length === 0 ? (
            <p className="muted">아직 글이 없어요.</p>
          ) : (
            <ul className="resource-list notice-admin-list">
              {items.map((n) => (
                <li key={n.id}>
                  <div className="resource-item">
                    <strong>{n.title}</strong>
                    {n.pinned && <span className="tag tag-green">고정</span>}
                    {n.hidden && <span className="tag tag-gray">내림</span>}
                    <p className="muted">
                      {n.date ? `${formatDotDate(n.date)} · ` : ""}
                      {toExcerpt(n.body, 90)}
                    </p>
                  </div>
                  {on && (
                    <div className="resource-actions">
                      {!n.hidden && (
                        <a className="resource-pill" href={`/notices/${n.id}`} target="_blank" rel="noopener noreferrer">
                          보기
                        </a>
                      )}
                      <details className="resource-edit">
                        <summary className="resource-pill">수정</summary>
                        <form action={saveNoticeFormAction} className="resource-form">
                          <input type="hidden" name="id" value={n.id} />
                          <Fields notice={n} />
                          <div className="resource-form-actions">
                            <button className="button button-dark" type="submit">
                              저장
                            </button>
                          </div>
                        </form>
                      </details>
                      <form action={setNoticeHiddenFormAction}>
                        <input type="hidden" name="id" value={n.id} />
                        <input type="hidden" name="hidden" value={n.hidden ? "false" : "true"} />
                        <button className="resource-pill resource-pill-quiet" type="submit" aria-label={`${n.title} ${n.hidden ? "다시 올리기" : "내리기"}`}>
                          {n.hidden ? "다시 올리기" : "내리기"}
                        </button>
                      </form>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
        )}
      </div>
    </>
  );
}
