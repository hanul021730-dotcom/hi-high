// SCR-A04 자료함 (FN-A08 · A08a): "양식함"(폴더 아코디언) · "자료" 탭. 양식을 화면에서 추가 · 수정 · 보관한다 — 저장은 Templates 시트 탭.
// 운영진 전용. 파일 원본은 드라이브 templates/<폴더명>/ 에 있고 여기는 링크만 모은다(사이트 업로드 없음). 클라이언트 JS 없이 <form action>.
import type { Metadata } from "next";
import Link from "next/link";
import { isSheetsConfigured } from "@/lib/env";
import { getSheetGid, sheetUrl } from "@/lib/google/sheets";
import { getTemplateBoard } from "@/lib/repo/templates";
import { RESOURCE_TAB_CATEGORIES, TEMPLATE_KINDS } from "@/lib/schemas/common";
import { FAQ_TAB } from "@/lib/schemas/faq";
import type { TemplateItem } from "@/lib/schemas/others";
import { archiveTemplateFormAction, saveTemplateFormAction } from "./actions";

export const metadata: Metadata = { title: "자료함", robots: { index: false, follow: false } };

const KIND_LABEL: Record<string, string> = { doc: "문서", sheet: "시트", form: "폼", slide: "슬라이드", folder: "폴더", link: "링크" };
type Tab = "forms" | "resources" | "add";

/** 추가 · 수정 공통 입력칸. folders = 폴더 입력 자동완성 목록. */
function SaveFields({ item, folders, allowNew = true }: { item?: TemplateItem; folders: readonly string[]; allowNew?: boolean }) {
  const current = item?.category ?? "";
  const options = current && !folders.includes(current) ? [...folders, current] : folders;
  return (
    <>
      <div className="row">
        <label>
          폴더
          <select name="categoryPick" defaultValue={current}>
            <option value="">{allowNew ? "— 폴더 고르기 (또는 오른쪽에 새 이름) —" : "— 폴더 고르기 —"}</option>
            {options.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </label>
        {allowNew ? (
          <label>
            새 폴더 이름 (선택)
            <input name="categoryNew" maxLength={30} placeholder="목록에 없을 때만 적어요" autoComplete="off" />
          </label>
        ) : (
          <span />
        )}
      </div>
      <div className="row">
        <label>
          제목
          <input name="title" required maxLength={60} defaultValue={item?.title ?? ""} placeholder="예: 하이하이 13기 서류 점수표" />
        </label>
      </div>
      <div className="row">
        <label>
          종류
          <select name="kind" defaultValue={item?.kind ?? ""}>
            <option value="">자동 (주소로 추정)</option>
            {TEMPLATE_KINDS.map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
        <label>
          링크 (https://)
          <input name="url" type="url" required maxLength={500} defaultValue={item?.url ?? ""} placeholder="https://docs.google.com/…" inputMode="url" />
        </label>
      </div>
      <label>
        설명 (선택)
        <input name="description" maxLength={120} defaultValue={item?.description ?? ""} placeholder="어떤 양식인지 한 줄" />
      </label>
      <div className="row">
        <label>
          사본 만들기 링크 (선택)
          <input name="copyUrl" type="url" maxLength={500} defaultValue={item?.copyUrl ?? ""} placeholder="https://…/copy" inputMode="url" />
        </label>
        <label>
          담당 (선택)
          <input name="ownerDept" maxLength={20} defaultValue={item?.ownerDept ?? ""} placeholder="예: 총무" />
        </label>
      </div>
      <label>
        순서 (선택, 작을수록 앞)
        <input name="order" type="number" min={0} max={9999} step={1} defaultValue={item && item.order !== 999 ? item.order : ""} inputMode="numeric" />
      </label>
    </>
  );
}

function Row({ t, tab, folders }: { t: TemplateItem; tab: "forms" | "resources"; folders: readonly string[] }) {
  return (
    <li>
      <div className="resource-item">
        <strong>{t.title}</strong> <span className="tag tag-gray">{KIND_LABEL[t.kind] ?? t.kind}</span>
        {tab === "resources" && <span className="tag tag-gray">{t.category}</span>}
        {t.description && <p className="muted">{t.description}</p>}
        {t.ownerDept && <small className="muted">담당: {t.ownerDept}</small>}
      </div>
      <div className="resource-actions">
        <a className="resource-pill" href={t.url} target="_blank" rel="noopener noreferrer">
          열기
        </a>
        {t.copyUrl && (
          <a className="resource-pill" href={t.copyUrl} target="_blank" rel="noopener noreferrer">
            사본
          </a>
        )}
        <details className="resource-edit">
          <summary className="resource-pill">수정</summary>
          <form action={saveTemplateFormAction} className="resource-form">
            <input type="hidden" name="id" value={t.id} />
            <input type="hidden" name="tab" value={tab} />
            <SaveFields item={t} folders={folders} allowNew={tab === "forms"} />
            <p className="muted">폴더 이름을 바꾸면 파일은 드라이브에서도 같은 이름 폴더(templates/폴더명/)로 옮겨 주세요.</p>
            <div className="resource-form-actions">
              <button className="button button-dark" type="submit">
                저장
              </button>
            </div>
          </form>
        </details>
        <form action={archiveTemplateFormAction}>
          <input type="hidden" name="id" value={t.id} />
          <input type="hidden" name="tab" value={tab} />
          <input type="hidden" name="archived" value="true" />
          <button className="resource-pill resource-pill-quiet" type="submit" aria-label={`${t.title} 보관`}>
            보관
          </button>
        </form>
      </div>
    </li>
  );
}

export default async function AdminResources({ searchParams }: { searchParams: Promise<{ tab?: string; msg?: string; error?: string }> }) {
  const [board, sp] = await Promise.all([getTemplateBoard(), searchParams]);
  const tab: Tab = sp.tab === "resources" ? "resources" : sp.tab === "add" ? "add" : "forms";
  const configured = isSheetsConfigured();
  const sheetLink = configured ? sheetUrl(await getSheetGid("Templates").catch(() => null)) : null;
  const faqSheetLink = configured ? sheetUrl(await getSheetGid(FAQ_TAB).catch(() => null)) : null; // FN-P19: FAQ는 시트에서 편집
  const folderNames = board.folders.map((f) => f.name);
  const total = board.folders.reduce((n, f) => n + f.items.length, 0);
  // 추가 탭의 폴더 드롭다운: 양식함 폴더 + 자료 탭 분류(자료 · 인수인계 · 에이전트)
  const addFolders = [...folderNames, ...RESOURCE_TAB_CATEGORIES.filter((c) => !folderNames.includes(c))];

  return (
    <>
      <header className="admin-top">
        <div>
          <p className="eyebrow">HIHIGH ADMIN</p>
          <h1>자료함</h1>
        </div>
        <div className="admin-top-actions">
          <Link href="/admin/resources?tab=add" className={`resource-add-btn ${tab === "add" ? "is-on" : ""}`}>
            ＋ 양식 추가
          </Link>
          {faqSheetLink && (
            <a className="status-pill" href={faqSheetLink} target="_blank" rel="noopener noreferrer">
              FAQ 시트에서 열기 ↗
            </a>
          )}
          {sheetLink && (
            <a className="status-pill" href={sheetLink} target="_blank" rel="noopener noreferrer">
              시트에서 열기 ↗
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
        <nav className="resource-tabs" aria-label="자료함 탭">
          <Link href="/admin/resources?tab=forms" className={`chip ${tab === "forms" ? "active" : ""}`} aria-current={tab === "forms" ? "page" : undefined}>
            양식함 <span className="muted">{total}</span>
          </Link>
          <Link href="/admin/resources?tab=resources" className={`chip ${tab === "resources" ? "active" : ""}`} aria-current={tab === "resources" ? "page" : undefined}>
            자료 <span className="muted">{board.resources.length}</span>
          </Link>
        </nav>

        {tab === "add" && (
          <section className="admin-panel" id="add">
            <h2>양식 추가</h2>
            <p className="muted">이미 있는 양식은 ‘양식함’ · ‘자료’ 탭에서 볼 수 있어요. 폴더가 양식함인지 자료인지에 따라 저장 후 해당 탭으로 이동해요.</p>
            <form action={saveTemplateFormAction} className="resource-form resource-add">
              <input type="hidden" name="tab" value="forms" />
              <SaveFields folders={addFolders} />
              <p className="muted">새 폴더가 필요하면 ‘새 폴더 이름’에 적으세요(드롭다운보다 우선해요). 드라이브에도 같은 이름 폴더(templates/폴더명/)를 만들어 주세요.</p>
              <div className="resource-form-actions">
                <button className="button button-dark" type="submit">
                  저장
                </button>
              </div>
            </form>
          </section>
        )}

        {tab === "add" ? null : tab === "forms" ? (
          board.folders.length === 0 ? (
            <section className="admin-panel">
              <p className="muted">아직 양식이 없어요. ‘＋ 양식 추가’ 탭에서 첫 양식을 넣어 보세요.</p>
            </section>
          ) : (
            board.folders.map((f, i) => (
              <details key={f.name} className="admin-panel resource-folder" open={i < 2}>
                <summary>
                  <span aria-hidden>📁</span> {f.name} <span className="muted">{f.items.length}</span>
                </summary>
                <ul className="resource-list">
                  {f.items.map((t) => (
                    <Row key={t.id} t={t} tab="forms" folders={folderNames} />
                  ))}
                </ul>
              </details>
            ))
          )
        ) : (
          <details className="admin-panel resource-folder" open>
            <summary>
              <span aria-hidden>📄</span> 자료 <span className="muted">{board.resources.length}</span>
            </summary>
            {board.resources.length === 0 ? (
              <p className="muted resource-empty">아직 등록된 자료가 없어요.</p>
            ) : (
              <ul className="resource-list">
                {board.resources.map((t) => (
                  <Row key={t.id} t={t} tab="resources" folders={RESOURCE_TAB_CATEGORIES} />
                ))}
              </ul>
            )}
          </details>
        )}

        {tab !== "add" && board.archived.length > 0 && (
          <details className="admin-panel resource-folder">
            <summary>
              <span aria-hidden>🗄</span> 보관함 <span className="muted">{board.archived.length}</span>
            </summary>
            <ul className="resource-list">
              {board.archived.map((t) => (
                <li key={t.id}>
                  <div className="resource-item">
                    <strong>{t.title}</strong> <span className="tag tag-gray">{t.category}</span>
                  </div>
                  <div className="resource-actions">
                    <form action={archiveTemplateFormAction}>
                      <input type="hidden" name="id" value={t.id} />
                      <input type="hidden" name="tab" value={tab} />
                      <input type="hidden" name="archived" value="false" />
                      <button className="resource-pill" type="submit">
                        되살리기
                      </button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </>
  );
}
