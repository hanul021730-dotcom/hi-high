// SCR-A04 자료함 (FN-A08): 양식함 · 인수인계 · 기타 묶음. 링크를 화면에서 추가 · 수정 · 보관한다 — 저장은 Templates 시트 탭.
// 운영진 전용. 파일은 드라이브 · 시트 · 폼이 원본이고 여기는 링크만 모은다.
import type { Metadata } from "next";
import { isSheetsConfigured } from "@/lib/env";
import { getSheetGid, sheetUrl } from "@/lib/google/sheets";
import { getTemplates } from "@/lib/repo/templates";
import { TEMPLATE_CATEGORIES } from "@/lib/schemas/common";
import { FAQ_TAB } from "@/lib/schemas/faq";
import type { TemplateItem } from "@/lib/schemas/others";
import { addTemplateFormAction, archiveTemplateFormAction, updateTemplateFormAction } from "./actions";

export const metadata: Metadata = { title: "자료함", robots: { index: false, follow: false } };

const KIND_LABEL: Record<string, string> = { doc: "문서", sheet: "시트", form: "폼", slide: "슬라이드", folder: "폴더", link: "링크" };

type Group = { key: string; label: string; category?: (typeof TEMPLATE_CATEGORIES)[number]; hint: string };
const GROUPS: Group[] = [
  { key: "forms", label: "양식함", category: "양식", hint: "구글 폼 · 시트 · 문서 양식의 공유 링크를 모아요. 링크 권한은 구글에서 따로 설정해요." },
  { key: "handover", label: "인수인계", category: "인수인계", hint: "다음 기수 운영진이 볼 문서 링크(구글 문서 · 노션 등)를 모아요." },
  { key: "etc", label: "그 밖의 자료", hint: "운영 · 회계 · 행사 · 홍보 · 리크루팅 · 에이전트 자료." },
];
const ETC_CATEGORIES = TEMPLATE_CATEGORIES.filter((c) => c !== "양식" && c !== "인수인계");

function LinkFields({ item, withCategory }: { item?: TemplateItem; withCategory?: boolean }) {
  return (
    <>
      <div className="row">
        <label>
          제목
          <input name="title" required maxLength={80} defaultValue={item?.title ?? ""} placeholder="예: 활동 제출 폼" />
        </label>
        <label>
          링크 (https://)
          <input name="url" type="url" required maxLength={500} defaultValue={item?.url ?? ""} placeholder="https://…" inputMode="url" />
        </label>
      </div>
      <label>
        설명 (선택)
        <input name="description" maxLength={200} defaultValue={item?.description ?? ""} placeholder="어떤 자료인지 한 줄" />
      </label>
      <div className="row">
        <label>
          사본 만들기 링크 (선택)
          <input name="copyUrl" type="url" maxLength={500} defaultValue={item?.copyUrl ?? ""} placeholder="https://…/copy" inputMode="url" />
        </label>
        {withCategory && (
          <label>
            분류
            <select name="category" defaultValue={item?.category ?? "운영"}>
              {ETC_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </>
  );
}

export default async function AdminResources({ searchParams }: { searchParams: Promise<{ msg?: string; error?: string }> }) {
  const [items, sp] = await Promise.all([getTemplates(), searchParams]);
  const sheetLink = isSheetsConfigured() ? sheetUrl(await getSheetGid("Templates").catch(() => null)) : null;
  const faqSheetLink = isSheetsConfigured() ? sheetUrl(await getSheetGid(FAQ_TAB).catch(() => null)) : null; // FN-P19: FAQ는 시트에서 편집
  const byGroup = (g: Group) => (g.category ? items.filter((t) => t.category === g.category) : items.filter((t) => t.category !== "양식" && t.category !== "인수인계"));

  return (
    <>
      <header className="admin-top">
        <div>
          <p className="eyebrow">HIHIGH ADMIN</p>
          <h1>자료함</h1>
        </div>
        <div className="admin-top-actions">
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
        {GROUPS.map((g) => {
          const list = byGroup(g);
          const withCategory = !g.category;
          return (
            <section key={g.key} id={`group-${g.key}`} className="admin-panel">
              <h2>{g.label}</h2>
              <p className="muted">{g.hint}</p>
              {list.length === 0 ? (
                <p className="muted">아직 등록된 링크가 없어요. 아래에서 추가해 보세요.</p>
              ) : (
                <ul className="resource-list">
                  {list.map((t) => (
                    <li key={t.id}>
                      <div className="resource-item">
                        <strong>{t.title}</strong> <span className="tag tag-gray">{KIND_LABEL[t.kind] ?? t.kind}</span>
                        {withCategory && <span className="tag tag-gray">{t.category}</span>}
                        {t.description && <p className="muted">{t.description}</p>}
                        {t.ownerDept && <small className="muted">담당: {t.ownerDept}</small>}
                        <details className="resource-edit">
                          <summary>수정</summary>
                          <form action={updateTemplateFormAction} className="resource-form">
                            <input type="hidden" name="id" value={t.id} />
                            <input type="hidden" name="group" value={g.key} />
                            {!withCategory && <input type="hidden" name="category" value={t.category} />}
                            <LinkFields item={t} withCategory={withCategory} />
                            <div className="resource-form-actions">
                              <button className="button button-dark" type="submit">
                                저장
                              </button>
                            </div>
                          </form>
                        </details>
                      </div>
                      <div className="resource-actions">
                        <a className="button button-white" href={t.url} target="_blank" rel="noopener noreferrer">
                          열기 ↗
                        </a>
                        {t.copyUrl && (
                          <a className="button button-dark" href={t.copyUrl} target="_blank" rel="noopener noreferrer">
                            사본 만들기
                          </a>
                        )}
                        <form action={archiveTemplateFormAction}>
                          <input type="hidden" name="id" value={t.id} />
                          <input type="hidden" name="group" value={g.key} />
                          <button className="button button-white danger-link" type="submit" aria-label={`${t.title} 보관`}>
                            보관
                          </button>
                        </form>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <form action={addTemplateFormAction} className="resource-form resource-add">
                <h3>링크 추가</h3>
                <input type="hidden" name="group" value={g.key} />
                {!withCategory && <input type="hidden" name="category" value={g.category} />}
                <LinkFields withCategory={withCategory} />
                <div className="resource-form-actions">
                  <button className="button button-dark" type="submit">
                    ＋ 추가
                  </button>
                </div>
              </form>
            </section>
          );
        })}
      </div>
    </>
  );
}
