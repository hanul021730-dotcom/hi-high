// SCR-A11 FAQ 관리 (FN-A15): /faq 문항을 화면에서 추가 · 수정 · 숨김 · 삭제한다. 저장은 Faq 시트 탭.
// 운영진 전용. 클라이언트 JS 없이 <form action> — 삭제 확인도 <details>로 한 번 더 누르게 한다.
// BL-55: [목록 · 수정] · [질문 추가] 탭(?view=new). 기본 문항 넣기는 문항이 하나도 없을 때 두 탭 모두에 보인다.
import type { Metadata } from "next";
import { AdminViewTabs, pickView } from "@/components/admin/view-tabs";
import { isSheetsConfigured } from "@/lib/env";
import { getSheetGid, sheetUrl } from "@/lib/google/sheets";
import { listFaqForAdmin } from "@/lib/repo/faq";
import { FAQ_CATEGORIES, FAQ_TAB, groupFaq, isPlaceholderAnswer, type FaqAdminItem, type FaqCategory } from "@/lib/schemas/faq";
import { deleteFaqFormAction, importDefaultFaqFormAction, saveFaqFormAction, setFaqPublishedFormAction } from "./actions";

export const metadata: Metadata = { title: "FAQ 관리", robots: { index: false, follow: false } };

// BL-83: 수정 칸에는 "공개 화면에 보이기" 체크를 두지 않는다 — 숨기기 · 다시 공개는 수정 칸 맨 아래 버튼 하나로만 한다(지금 값은 그대로 저장).
function Fields({ item, category }: { item?: FaqAdminItem; category?: FaqCategory }) {
  return (
    <>
      <div className="row">
        <label>
          분류
          <select name="category" defaultValue={item?.category ?? category ?? "지원"}>
            {FAQ_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label>
          순서 (선택, 작을수록 앞)
          <input name="order" type="number" min={0} max={9999} step={1} defaultValue={item && item.order !== 999 ? item.order : ""} inputMode="numeric" placeholder={item ? "" : "비우면 맨 뒤"} />
        </label>
      </div>
      <label>
        질문 (120자)
        <input name="question" required maxLength={120} defaultValue={item?.question ?? ""} placeholder="예: 봉사 경험이 없어도 지원 가능한가요?" />
      </label>
      <label>
        답변 (2000자 · 빈 줄로 문단 구분 · https 주소와 /recruit 같은 사이트 경로는 링크가 돼요)
        <textarea name="answer" rows={item ? 6 : 4} maxLength={2000} defaultValue={item && !isPlaceholderAnswer(item.answer) ? item.answer : ""} placeholder="아직 답이 없으면 비워 두세요. ‘.’으로 저장되고 공개 화면에는 ‘답변을 준비하고 있어요’로 보여요." />
      </label>
      {item ? (
        item.published && <input type="hidden" name="published" value="on" />
      ) : (
        <label className="checkbox-label">
          <input type="checkbox" name="published" defaultChecked /> 공개 화면(/faq)에 보이기
        </label>
      )}
    </>
  );
}

export default async function AdminFaq({ searchParams }: { searchParams: Promise<{ msg?: string; error?: string; view?: string }> }) {
  const [list, sp] = await Promise.all([
    listFaqForAdmin().catch((error: unknown) => {
      console.warn("[admin:faq] list failed", error instanceof Error ? error.message : error);
      return null;
    }),
    searchParams,
  ]);
  const items = list?.items ?? [];
  const sheets = isSheetsConfigured();
  const sheetLink = sheets ? sheetUrl(await getSheetGid(FAQ_TAB).catch(() => null)) : null;
  const groups = groupFaq(items);
  const todo = items.filter((i) => isPlaceholderAnswer(i.answer)).length;
  const hidden = items.filter((i) => !i.published).length;
  const view = pickView(sp.view, ["list", "new"] as const);

  return (
    <>
      {/* BL-83: 폰에서는 이 제목 줄(공개 화면 보기 · 시트에서 열기)을 숨긴다 */}
      <header className="admin-top admin-top-desk">
        <div>
          <p className="eyebrow">HIHIGH ADMIN</p>
          <h1>FAQ 관리</h1>
        </div>
        <div className="admin-top-actions">
          <a className="status-pill" href="/faq" target="_blank" rel="noopener noreferrer">
            공개 화면 보기
          </a>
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
        {!sheets && (
          <div className="admin-alert" role="note">
            지금은 예시 데이터라 추가 · 수정 · 삭제가 저장되지 않아요. 시트를 연결하면 Faq 탭에 저장돼요.
          </div>
        )}
        {!list && (
          <div className="admin-alert" role="alert">
            시트에서 문항을 읽지 못했어요. 잠시 후 새로고침해 주세요.
          </div>
        )}
        {list && list.invalid > 0 && (
          <div className="admin-alert" role="note">
            시트에 읽지 못한 줄이 {list.invalid}개 있어요(질문 · 답변이 비었거나 id가 겹쳐요). [시트에서 열기]로 고쳐 주세요.
          </div>
        )}
        <AdminViewTabs
          base="/admin/faq"
          current={view}
          tabs={[
            { key: "list", label: "목록 · 수정", count: items.length },
            { key: "new", label: "질문 추가" },
          ]}
        />
        {view === "list" && items.length > 0 && (
          <p className="admin-summary-line">
            공개 {items.length - hidden}개 · 숨김 {hidden}개 · 답변 필요 {todo}개
          </p>
        )}
        {list && sheets && items.length === 0 && list.invalid === 0 && (
          <section className="admin-panel">
            <h2>기본 문항 넣기</h2>
            <p className="muted">
              {list.missing ? "시트에 아직 Faq 탭이 없어요. " : "아직 문항이 없어요. "}
              정리해 둔 기본 문항 31개(지원 10 · 활동 11 · 부서 4 · 기타 6)를 한 번에 넣을 수 있어요. 답변을 아직 못 받은 11개는 답변이 ‘.’으로 들어가니, 넣은 뒤 여기서 채워 주세요.
            </p>
            <form action={importDefaultFaqFormAction}>
              <button className="button button-dark" type="submit">
                기본 문항 31개 넣기
              </button>
            </form>
          </section>
        )}

        {view === "new" && (
        <section className="admin-panel">
          <h2>질문 추가</h2>
          <p className="muted">
            지금 {items.length}개 중 공개 {items.length - hidden}개 · 숨김 {hidden}개 · 답변 필요 {todo}개예요. 저장하면 /faq에 바로 반영돼요.
          </p>
          <form action={saveFaqFormAction} className="resource-form resource-add">
            <Fields />
            <div className="resource-form-actions">
              <button className="button button-dark" type="submit">
                추가
              </button>
            </div>
          </form>
        </section>
        )}

        {/* BL-79: 첫 분류만 펼쳐 두고 나머지는 접는다(질문이 많아 화면이 너무 길어서) */}
        {view === "list" && groups.map((g, gi) => (
          <details key={g.category} className="admin-panel resource-folder" open={gi === 0}>
            <summary>
              {g.category} <span className="muted">{g.items.length}개</span>
            </summary>
            <ul className="resource-list">
              {g.items.map((f) => {
                const placeholder = isPlaceholderAnswer(f.answer);
                return (
                  <li key={f.id} className="faq-admin-li">
                    <div className="resource-item faq-admin-item">
                      <strong>{f.question}</strong>
                      {placeholder && <span className="tag">답변 필요</span>}
                      {!f.published && <span className="tag tag-gray">숨김</span>}
                      <p className="muted">{placeholder ? "아직 답변이 없어요. [수정]에서 채워 주세요." : f.answer.length > 90 ? `${f.answer.slice(0, 90)}…` : f.answer}</p>
                    </div>
                    <div className="resource-actions">
                      {/* BL-83: [수정]을 열면 이 문항의 수정 칸만 보인다. 숨기기 · 삭제는 수정 칸 맨 아래([관리] 버튼은 없앰) */}
                      <details className="resource-edit faq-edit">
                        <summary className="resource-pill">수정</summary>
                        <form action={saveFaqFormAction} className="resource-form">
                          <input type="hidden" name="id" value={f.id} />
                          <Fields item={f} />
                          <div className="resource-form-actions">
                            <button className="button button-dark" type="submit">
                              저장
                            </button>
                          </div>
                        </form>
                        <div className="faq-edit-more">
                          <form action={setFaqPublishedFormAction}>
                            <input type="hidden" name="id" value={f.id} />
                            <input type="hidden" name="published" value={f.published ? "false" : "true"} />
                            <button className="resource-pill resource-pill-quiet" type="submit" aria-label={`${f.question} ${f.published ? "숨기기" : "다시 공개"}`}>
                              {f.published ? "숨기기" : "다시 공개"}
                            </button>
                          </form>
                          <details className="resource-edit faq-delete">
                            <summary className="resource-pill resource-pill-quiet">삭제</summary>
                            <form action={deleteFaqFormAction} className="resource-form">
                              <input type="hidden" name="id" value={f.id} />
                              <p className="muted">이 질문을 시트에서 완전히 지워요. 되돌릴 수 없어요. 잠깐 내리려면 [숨기기]를 쓰세요.</p>
                              <div className="resource-form-actions">
                                <button className="button button-white danger-link" type="submit" aria-label={`${f.question} 완전히 삭제`}>
                                  완전히 삭제
                                </button>
                              </div>
                            </form>
                          </details>
                        </div>
                      </details>
                    </div>
                  </li>
                );
              })}
            </ul>
          </details>
        ))}
      </div>
    </>
  );
}
