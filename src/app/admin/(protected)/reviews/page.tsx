// SCR-A09 후기 관리 (FN-A13): 홈 후기 띠에 나오는 부서별 후기를 추가하고 내린다. 저장은 Reviews 시트 탭(지우지 않고 hidden).
// BL-55: [목록 · 수정] · [후기 추가] 탭(?view=new)
import type { Metadata } from "next";
import Link from "next/link";
import { AdminViewTabs, pickView } from "@/components/admin/view-tabs";
import { isSheetsConfigured } from "@/lib/env";
import { getSheetGid, sheetUrl } from "@/lib/google/sheets";
import { listReviewsForAdmin } from "@/lib/repo/reviews";
import { REVIEW_DEPTS, REVIEW_TAB } from "@/lib/schemas/review";
import { addReviewFormAction, setReviewHiddenFormAction } from "./actions";

export const metadata: Metadata = { title: "후기 관리", robots: { index: false, follow: false } };

export default async function AdminReviews({ searchParams }: { searchParams: Promise<{ msg?: string; error?: string; view?: string }> }) {
  const [list, sp] = await Promise.all([
    listReviewsForAdmin().catch((error: unknown) => {
      console.warn("[admin:reviews] list failed", error);
      return null;
    }),
    searchParams,
  ]);
  const items = list?.items ?? [];
  const missing = list?.missing ?? false;
  const sheets = isSheetsConfigured();
  const sheetLink = sheets ? sheetUrl(await getSheetGid(REVIEW_TAB).catch(() => null)) : null;
  const view = pickView(sp.view, ["list", "new"] as const);

  return (
    <>
      <header className="admin-top">
        <div>
          <p className="eyebrow">HIHIGH ADMIN</p>
          <h1>후기 관리</h1>
        </div>
        <div className="admin-top-actions">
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
            지금은 예시 데이터라 추가 · 내리기가 저장되지 않아요. 시트를 연결하면 Reviews 탭에 저장돼요.
          </div>
        )}
        {!list && (
          <div className="admin-alert" role="alert">
            시트에서 후기를 읽지 못했어요. 잠시 후 새로고침해 주세요.
          </div>
        )}
        {missing && (
          <div className="admin-message" role="note">
            시트에 아직 {REVIEW_TAB} 탭이 없어요. 첫 후기를 추가하면 탭이 자동으로 만들어져요.
          </div>
        )}
        <AdminViewTabs
          base="/admin/reviews"
          current={view}
          tabs={[
            { key: "list", label: "목록 · 수정", count: items.length },
            { key: "new", label: "후기 추가" },
          ]}
        />
        {view === "new" && (
        <section className="admin-panel">
          <h2>후기 추가</h2>
          <p className="muted">홈 맨 아래 후기 띠에 부서별로 흘러가요. 이름은 가려서 적어 주세요(예: 민**).</p>
          <form action={addReviewFormAction} className="resource-form resource-add">
            <div className="row">
              <label>
                부서
                <select name="dept" defaultValue="봉사부">
                  {REVIEW_DEPTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                이름 (가려서)
                <input name="name" required maxLength={7} placeholder="민**" />
              </label>
              <label>
                기수
                <input name="term" type="number" required min={1} max={99} placeholder="12" />
              </label>
            </div>
            <label>
              후기 (10~300자)
              <textarea name="body" required minLength={10} maxLength={300} rows={3} />
            </label>
            <div className="resource-form-actions">
              <button className="button button-dark" type="submit">
                추가
              </button>
            </div>
          </form>
        </section>
        )}
        {view === "list" && items.length === 0 && (
          <p className="admin-empty">
            아직 후기가 없어요. <Link href="/admin/reviews?view=new">후기 추가</Link> 탭에서 첫 후기를 올려 주세요.
          </p>
        )}
        {view === "list" && REVIEW_DEPTS.map((dept) => {
          const list = items.filter((r) => r.dept === dept);
          return (
            <section key={dept} className="admin-panel">
              <h2>
                {dept} <span className="muted">{list.filter((r) => !r.hidden).length}개 공개</span>
              </h2>
              {list.length === 0 ? (
                <p className="muted">아직 후기가 없어요.</p>
              ) : (
                <ul className="resource-list">
                  {list.map((r) => (
                    <li key={r.id}>
                      <div className="resource-item">
                        <strong>{r.name}</strong> <span className="tag tag-gray">{r.term}기</span>
                        {r.hidden && <span className="tag tag-gray">내림</span>}
                        <p className="muted">{r.body}</p>
                      </div>
                      <div className="resource-actions">
                        <form action={setReviewHiddenFormAction}>
                          <input type="hidden" name="id" value={r.id} />
                          <input type="hidden" name="hidden" value={r.hidden ? "false" : "true"} />
                          <button className={`button button-white${r.hidden ? "" : " danger-link"}`} type="submit" aria-label={`${r.name} 후기 ${r.hidden ? "되살리기" : "내리기"}`}>
                            {r.hidden ? "되살리기" : "내리기"}
                          </button>
                        </form>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
