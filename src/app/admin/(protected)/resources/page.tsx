// SCR-A04 자료함 (FN-A08 · A08a · A08b): "양식함"(폴더 아코디언) · "자료" 탭. 양식을 화면에서 추가 · 수정 · 보관한다 — 저장은 Templates 시트 탭.
// 폴더마다 메모(카드, 긴 메모는 접힘)를 쓰고, 폴더 안에서 바로 메모 · 양식을 추가한다(Notes · Templates 시트 탭). 운영진 전용. 파일 원본은 드라이브 templates/<폴더명>/ 에 있고 여기는 링크만 모은다(사이트 업로드 없음). 클라이언트 JS 없이 <form action>.
import type { Metadata } from "next";
import Link from "next/link";
import { isSheetsConfigured } from "@/lib/env";
import { getSheetGid, sheetUrl } from "@/lib/google/sheets";
import { toParagraphs } from "@/lib/format";
import { getNotes } from "@/lib/repo/notes";
import { getTemplateBoard } from "@/lib/repo/templates";
import { RESOURCE_TAB_CATEGORIES, TEMPLATE_KINDS } from "@/lib/schemas/common";
import { FAQ_TAB } from "@/lib/schemas/faq";
import { groupNotes, type NoteItem } from "@/lib/schemas/note";
import type { TemplateItem } from "@/lib/schemas/others";
import { archiveNoteFormAction, archiveTemplateFormAction, saveNoteFormAction, saveTemplateFormAction } from "./actions";

export const metadata: Metadata = { title: "자료함", robots: { index: false, follow: false } };

const KIND_LABEL: Record<string, string> = { doc: "문서", sheet: "시트", form: "폼", slide: "슬라이드", folder: "폴더", link: "링크" };
type Tab = "forms" | "resources" | "add" | "note";

/** 메모 입력칸. folder가 있으면 그 폴더에 쓰고, 없으면 폴더를 고르거나 새로 만든다. */
function NoteFields({ note, folder, folders, allowNew = true }: { note?: NoteItem; folder?: string; folders?: readonly string[]; allowNew?: boolean }) {
  return (
    <>
      {folder ? (
        <input type="hidden" name="categoryPick" value={folder} />
      ) : (
        <div className="row">
          <label>
            폴더
            <select name="categoryPick" defaultValue={note?.category ?? ""} required={!allowNew}>
              <option value="">{allowNew ? "— 폴더 고르기 (또는 오른쪽에 새 이름) —" : "— 폴더 고르기 —"}</option>
              {(folders ?? []).map((f) => (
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
      )}
      <label>
        제목
        <input name="title" required maxLength={80} defaultValue={note?.title ?? ""} placeholder="예: 활동 진행 시 유의점" />
      </label>
      <label>
        메모 (3000자, 연락처도 적을 수 있어요)
        <textarea name="body" rows={6} maxLength={3000} defaultValue={note?.body ?? ""} />
      </label>
    </>
  );
}

/** 긴 메모는 앞부분만 보이고 '더 보기'로 편다(체크박스 + CSS, 클라이언트 JS 없음). */
function isLongNote(body: string): boolean {
  return body.length > 150 || body.split("\n").length > 4;
}

/** 폴더 안 메모 카드. showFolder = 자료 탭처럼 여러 분류의 메모가 섞일 때 분류 이름을 같이 보여 준다. */
function NoteCards({ notes, tab, showFolder = false }: { notes: NoteItem[]; tab: "forms" | "resources"; showFolder?: boolean }) {
  if (notes.length === 0) return null;
  return (
    <ul className="note-cards">
      {notes.map((n) => {
        const long = isLongNote(n.body);
        return (
          <li key={n.id} className={`note-card ${long ? "is-long" : ""}`}>
            {/* 제목 줄을 누르면 메모가 접히고(제목만) 다시 누르면 펴진다 — <details>, JS 없음 */}
            <details className="note-fold">
            <summary className="note-head">
              <span aria-hidden>📝</span>
              <strong>{n.title}</strong>
              {showFolder && <span className="tag tag-gray">{n.category}</span>}
            </summary>
            <div className="note-text">
              {toParagraphs(n.body).map((p, i) => (
                <p key={i} className="note-body">
                  {p}
                </p>
              ))}
            </div>
            {long && (
              <label className="note-more">
                <input type="checkbox" className="visually-hidden" />
                <span className="note-more-open">▾ 더 보기</span>
                <span className="note-more-close">▴ 접기</span>
              </label>
            )}
            <div className="note-foot">
              <small className="muted">{n.updatedAt ? `고친 때 ${n.updatedAt}` : ""}</small>
              <div className="resource-actions">
                <details className="resource-edit">
                  <summary className="resource-pill">수정</summary>
                  <form action={saveNoteFormAction} className="resource-form">
                    <input type="hidden" name="id" value={n.id} />
                    <input type="hidden" name="tab" value={tab} />
                    <NoteFields note={n} folder={n.category} />
                    <div className="resource-form-actions">
                      <button className="button button-dark" type="submit">
                        저장
                      </button>
                    </div>
                  </form>
                </details>
                <form action={archiveNoteFormAction}>
                  <input type="hidden" name="id" value={n.id} />
                  <input type="hidden" name="tab" value={tab} />
                  <input type="hidden" name="folder" value={n.category} />
                  <input type="hidden" name="archived" value="true" />
                  <button className="resource-pill resource-pill-quiet" type="submit" aria-label={`${n.title} 메모 보관`}>
                    보관
                  </button>
                </form>
              </div>
            </div>
            </details>
          </li>
        );
      })}
    </ul>
  );
}

/** 폴더 안에서 바로 메모 · 양식을 넣는 버튼 두 개. folder가 있으면 그 폴더로 정해지고, 없으면(자료 탭) folders에서 고른다. */
function FolderAdd({ folder, folders, tab }: { folder?: string; folders: readonly string[]; tab: "forms" | "resources" }) {
  return (
    <div className="folder-add">
      <details className="resource-edit">
        <summary className="resource-pill">＋ {folder ? "이 폴더에 " : ""}메모 쓰기</summary>
        <form action={saveNoteFormAction} className="resource-form">
          <input type="hidden" name="tab" value={tab} />
          <NoteFields folder={folder} folders={folders} allowNew={false} />
          <div className="resource-form-actions">
            <button className="button button-dark" type="submit">
              메모 저장
            </button>
          </div>
        </form>
      </details>
      <details className="resource-edit">
        <summary className="resource-pill">＋ {folder ? "이 폴더에 " : ""}양식 추가</summary>
        <form action={saveTemplateFormAction} className="resource-form">
          <input type="hidden" name="tab" value={tab} />
          <SaveFields folder={folder} folders={folders} allowNew={false} />
          <p className="muted">파일 원본은 드라이브의 같은 이름 폴더(templates/폴더명/)에 두고, 여기에는 링크를 적어요.</p>
          <div className="resource-form-actions">
            <button className="button button-dark" type="submit">
              양식 저장
            </button>
          </div>
        </form>
      </details>
    </div>
  );
}

/** 추가 · 수정 공통 입력칸. folders = 폴더 드롭다운 목록. folder가 있으면 그 폴더로 정해지고 폴더 칸은 숨긴다. */
function SaveFields({ item, folder, folders, allowNew = true }: { item?: TemplateItem; folder?: string; folders: readonly string[]; allowNew?: boolean }) {
  const current = item?.category ?? "";
  const options = current && !folders.includes(current) ? [...folders, current] : folders;
  return (
    <>
      {folder ? (
        <input type="hidden" name="categoryPick" value={folder} />
      ) : (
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
      )}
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

export default async function AdminResources({ searchParams }: { searchParams: Promise<{ tab?: string; msg?: string; error?: string; open?: string }> }) {
  const [board, allNotes, sp] = await Promise.all([getTemplateBoard(), getNotes(), searchParams]);
  const tab: Tab = sp.tab === "forms" ? "forms" : sp.tab === "add" ? "add" : sp.tab === "note" ? "note" : "resources";
  const notes = groupNotes(allNotes);
  const isResourceFolder = (name: string) => (RESOURCE_TAB_CATEGORIES as readonly string[]).includes(name);
  const configured = isSheetsConfigured();
  const sheetLink = configured ? sheetUrl(await getSheetGid("Templates").catch(() => null)) : null;
  const faqSheetLink = configured ? sheetUrl(await getSheetGid(FAQ_TAB).catch(() => null)) : null; // FN-P19: FAQ는 시트에서 편집
  // 파일이 없어도 메모가 있는 폴더는 보인다(자료 분류가 아닌 폴더만)
  const folderViews = [
    ...board.folders.map((f) => ({ name: f.name, items: f.items })),
    ...[...notes.byFolder.keys()].filter((name) => !isResourceFolder(name) && !board.folders.some((f) => f.name === name)).map((name) => ({ name, items: [] as TemplateItem[] })),
  ];
  const folderNames = folderViews.map((f) => f.name);
  // 탭 숫자는 파일(양식) + 메모를 함께 센다 — 폴더 머리글 숫자와 같은 기준
  const total = folderViews.reduce((n, f) => n + f.items.length + (notes.byFolder.get(f.name)?.length ?? 0), 0);
  const resourceNoteCount = RESOURCE_TAB_CATEGORIES.reduce((n, c) => n + (notes.byFolder.get(c)?.length ?? 0), 0);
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
          <Link href="/admin/resources?tab=note" className={`resource-add-btn ${tab === "note" ? "is-on" : ""}`}>
            ＋ 메모 쓰기
          </Link>
          {faqSheetLink && (
            <a className="status-pill" href={faqSheetLink} target="_blank" rel="noopener noreferrer">
              FAQ 시트에서 열기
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
        <nav className="resource-tabs" aria-label="자료함 탭">
          <Link href="/admin/resources?tab=resources" className={`chip ${tab === "resources" ? "active" : ""}`} aria-current={tab === "resources" ? "page" : undefined}>
            자료 <span className="muted">{board.resources.length + resourceNoteCount}</span>
          </Link>
          <Link href="/admin/resources?tab=forms" className={`chip ${tab === "forms" ? "active" : ""}`} aria-current={tab === "forms" ? "page" : undefined}>
            양식함 <span className="muted">{total}</span>
          </Link>
        </nav>

        {tab === "note" && (
          <section className="admin-panel" id="note">
            <h2>메모 쓰기</h2>
            <p className="muted">활동별(폴더별) 유의점 · 컨택한 곳 연락처 · 인수인계 내용을 적어 두는 곳이에요. 폴더는 아래에서 고르거나 새로 만들 수 있어요.</p>
            <form action={saveNoteFormAction} className="resource-form resource-add">
              <NoteFields folders={[...folderNames, ...RESOURCE_TAB_CATEGORIES.filter((c) => !folderNames.includes(c))]} />
              <div className="resource-form-actions">
                <button className="button button-dark" type="submit">
                  저장
                </button>
              </div>
            </form>
          </section>
        )}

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

        {tab === "add" || tab === "note" ? null : tab === "forms" ? (
          folderViews.length === 0 ? (
            <section className="admin-panel">
              <p className="muted">아직 양식이 없어요. ‘＋ 양식 추가’나 ‘＋ 메모 쓰기’에서 첫 항목을 넣어 보세요.</p>
            </section>
          ) : (
            folderViews.map((f, i) => (
              <details key={f.name} className="admin-panel resource-folder" open={i < 2 || f.name === sp.open}>
                <summary>
                  <span aria-hidden>📁</span> {f.name} <span className="muted">{f.items.length + (notes.byFolder.get(f.name)?.length ?? 0)}</span>
                </summary>
                <NoteCards notes={notes.byFolder.get(f.name) ?? []} tab="forms" />
                <FolderAdd folder={f.name} folders={folderNames} tab="forms" />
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
              <span aria-hidden>📄</span> 자료 <span className="muted">{board.resources.length + resourceNoteCount}</span>
            </summary>
            <NoteCards notes={RESOURCE_TAB_CATEGORIES.flatMap((name) => notes.byFolder.get(name) ?? [])} tab="resources" showFolder />
            <FolderAdd folders={RESOURCE_TAB_CATEGORIES} tab="resources" />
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

        {tab !== "add" && tab !== "note" && (board.archived.length > 0 || notes.archived.length > 0) && (
          <details className="admin-panel resource-folder">
            <summary>
              <span aria-hidden>🗄</span> 보관함 <span className="muted">{board.archived.length + notes.archived.length}</span>
            </summary>
            <ul className="resource-list">
              {notes.archived.map((n) => (
                <li key={n.id}>
                  <div className="resource-item">
                    <strong>{n.title}</strong> <span className="tag tag-gray">메모</span> <span className="tag tag-gray">{n.category}</span>
                  </div>
                  <div className="resource-actions">
                    <form action={archiveNoteFormAction}>
                      <input type="hidden" name="id" value={n.id} />
                      <input type="hidden" name="tab" value={tab} />
                      <input type="hidden" name="archived" value="false" />
                      <button className="resource-pill" type="submit">
                        되살리기
                      </button>
                    </form>
                  </div>
                </li>
              ))}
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
