// SCR-A04 자료함 (FN-A08): Templates 탭을 분류별로. 링크만 모은다 — 파일은 드라이브 · 시트 · 폼이 원본.
import type { Metadata } from "next";
import { isSheetsConfigured } from "@/lib/env";
import { getSheetGid, sheetUrl } from "@/lib/google/sheets";
import { getTemplates } from "@/lib/repo/templates";

export const metadata: Metadata = { title: "자료함", robots: { index: false, follow: false } };

const KIND_LABEL: Record<string, string> = { doc: "문서", sheet: "시트", form: "폼", slide: "슬라이드", folder: "폴더", link: "링크" };

export default async function AdminResources() {
  const items = await getTemplates();
  const sheetLink = isSheetsConfigured() ? sheetUrl(await getSheetGid("Templates").catch(() => null)) : null;
  const categories = [...new Set(items.map((t) => t.category))];
  return (
    <>
      <header className="admin-top">
        <div>
          <p className="eyebrow">HIHIGH ADMIN</p>
          <h1>자료함</h1>
        </div>
        <div className="admin-top-actions">
          {sheetLink && (
            <a className="status-pill" href={sheetLink} target="_blank" rel="noopener noreferrer">
              시트에서 추가 · 수정 ↗
            </a>
          )}
        </div>
      </header>
      <div className="admin-content">
        {categories.length === 0 && (
          <div className="admin-panel">
            <p className="muted">등록된 자료가 없어요. 스프레드시트 Templates 탭에 행을 추가하세요.</p>
          </div>
        )}
        {categories.map((cat) => (
          <section key={cat} className="admin-panel">
            <h2>{cat}</h2>
            <ul className="resource-list">
              {items
                .filter((t) => t.category === cat)
                .map((t) => (
                  <li key={t.id}>
                    <div>
                      <strong>{t.title}</strong> <span className="tag tag-gray">{KIND_LABEL[t.kind] ?? t.kind}</span>
                      {t.description && <p className="muted">{t.description}</p>}
                      {t.ownerDept && <small className="muted">담당: {t.ownerDept}</small>}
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
                    </div>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
