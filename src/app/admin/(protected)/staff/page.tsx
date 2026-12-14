// SCR-A12 임원진 관리 (FN-A16): 기수별 임원을 화면에서 추가 · 수정 · 숨김 · 삭제한다. 저장은 Staff 시트 탭 → 공개 /executives 조직도.
// 운영진 전용. 클라이언트 JS 없이 <form action> — 삭제 확인도 <details>로 한 번 더 누르게 한다.
// BL-55: [목록 · 수정] · [임원 추가] 탭(?view=new). 기수(?term=)는 탭을 바꿔도 유지된다.
// BL-57: [임원 추가] 탭은 기수를 고르면 조직도 9자리 + 직책 직접 3줄 표로 한 번에 추가 · 수정(이미 있는 사람은 이름이 채워져 있음).
import type { Metadata } from "next";
import Link from "next/link";
import { AdminViewTabs, pickView } from "@/components/admin/view-tabs";
import { isSheetsConfigured } from "@/lib/env";
import { getSheetGid, sheetUrl } from "@/lib/google/sheets";
import { listStaffForAdmin } from "@/lib/repo/staff";
import { STAFF_DEPTS, STAFF_EXTRA_ROWS, STAFF_SLOTS, STAFF_TAB, type StaffAdminItem } from "@/lib/schemas/others";
import { SubmitOnceButton } from "@/components/admin/submit-once-button";
import { deleteStaffFormAction, saveStaffBulkFormAction, saveStaffFormAction, setStaffActiveFormAction } from "./actions";

export const metadata: Metadata = { title: "임원진 관리", robots: { index: false, follow: false } };

const deptLabel = (d: string) => (!d || d === "공통" ? "회장단" : d);

function Fields({ item, term }: { item?: StaffAdminItem; term: number }) {
  return (
    <>
      <div className="row">
        <label>
          기수
          <input name="term" type="number" min={1} max={999} required defaultValue={item?.term ?? (term || "")} inputMode="numeric" />
        </label>
        <label>
          부서
          <select name="dept" defaultValue={item?.dept || "공통"}>
            {STAFF_DEPTS.map((d) => (
              <option key={d} value={d}>
                {d === "공통" ? "공통(회장단)" : d}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="row">
        <label>
          직책 (20자)
          <input name="role" required maxLength={20} defaultValue={item?.role ?? ""} placeholder="예: 회장, 부회장, 총무, 봉사부장, 문화차장" />
        </label>
        <label>
          이름 (20자)
          <input name="name" required maxLength={20} defaultValue={item?.name ?? ""} placeholder="예: 김하이" />
        </label>
      </div>
      <label>
        한마디 (선택, 60자)
        <input name="intro" maxLength={60} defaultValue={item?.intro ?? ""} placeholder="임원진 화면 이름 아래에 작게 보여요" />
      </label>
      <div className="row">
        <label>
          사진 (선택 · 드라이브 공유 링크 또는 파일 id)
          <input name="photo" maxLength={300} defaultValue={item?.photoFileId ?? ""} placeholder="본인 동의 후 site/staff 폴더의 사진 링크" />
        </label>
        <label>
          순서 (선택, 작을수록 앞)
          <input name="order" type="number" min={0} max={9999} step={1} defaultValue={item && item.order !== 999 ? item.order : ""} inputMode="numeric" placeholder={item ? "" : "비우면 그 기수 맨 뒤"} />
        </label>
      </div>
      <label className="checkbox-label">
        <input type="checkbox" name="active" defaultChecked={item ? item.active : true} /> 임원진 화면(/executives)에 보이기
      </label>
    </>
  );
}

/** 한 기수 임원진 한 번에 추가 · 수정 표(BL-57). 9자리는 직책이 정해져 있고, 이미 있는 사람은 이름 · 한마디 · 사진이 채워져 있다. */
function BulkForm({ term, own, terms }: { term: number; own: StaffAdminItem[]; terms: number[] }) {
  const used = new Set<string>();
  const slotRows = STAFF_SLOTS.map((slot) => {
    const found = own.find((s) => s.role === slot.role && !used.has(s.id));
    if (found) used.add(found.id);
    return { slot, item: found };
  });
  // 9자리 밖 직책은 직접 쓰는 줄에 채운다(최대 STAFF_EXTRA_ROWS명)
  const extras = own.filter((s) => !used.has(s.id) && !STAFF_SLOTS.some((x) => x.role === s.role)).slice(0, STAFF_EXTRA_ROWS);
  const extraRows = Array.from({ length: STAFF_EXTRA_ROWS }, (_, i) => extras[i]);
  const options = [...new Set([term, ...terms, (terms[0] ?? term) + 1])].filter((n) => n > 0).sort((a, b) => b - a);
  return (
    <section className="admin-panel">
      <h2>{term}기 임원진 한 번에 추가 · 수정</h2>
      <form method="get" className="staff-bulk-term">
        <input type="hidden" name="view" value="new" />
        <label>
          기수
          <select name="term" defaultValue={term}>
            {options.map((n) => (
              <option key={n} value={n}>
                {n}기
              </option>
            ))}
          </select>
        </label>
        <button className="button button-white" type="submit">
          이 기수로 보기
        </button>
      </form>
      <p className="muted">이름을 적은 줄만 저장돼요. 이미 있는 사람은 이름이 채워져 있고, 고친 칸만 수정돼요. 이름을 지워도 삭제되지 않아요(삭제는 목록 탭에서).</p>
      <form action={saveStaffBulkFormAction} className="staff-bulk">
        <input type="hidden" name="term" value={term} />
        <div className="staff-bulk-head" aria-hidden>
          <span>직책</span>
          <span>이름</span>
          <span>한마디(선택)</span>
          <span>사진 링크(선택)</span>
        </div>
        {slotRows.map(({ slot, item }, i) => (
          <div key={slot.role} className="staff-bulk-row">
            <span className="staff-bulk-role">
              {slot.role}
              {item && <span className="tag tag-gray">등록됨</span>}
            </span>
            {item && <input type="hidden" name={`r${i}_id`} value={item.id} />}
            <input name={`r${i}_name`} maxLength={20} defaultValue={item?.name ?? ""} placeholder="이름" aria-label={`${slot.role} 이름`} />
            <input name={`r${i}_intro`} maxLength={60} defaultValue={item?.intro ?? ""} placeholder="한마디" aria-label={`${slot.role} 한마디`} />
            <input name={`r${i}_photo`} maxLength={300} defaultValue={item?.photoFileId ?? ""} placeholder="드라이브 링크" aria-label={`${slot.role} 사진 링크`} />
          </div>
        ))}
        {extraRows.map((item, k) => {
          const i = STAFF_SLOTS.length + k;
          return (
            <div key={`x${k}`} className="staff-bulk-row is-extra">
              <span className="staff-bulk-role">
                <input name={`r${i}_role`} maxLength={20} defaultValue={item?.role ?? ""} placeholder="직책 (예: 기자단장)" aria-label={`직접 쓰는 직책 ${k + 1}`} />
                <select name={`r${i}_dept`} defaultValue={item?.dept || "공통"} aria-label={`직접 쓰는 직책 ${k + 1} 부서`}>
                  {STAFF_DEPTS.map((d) => (
                    <option key={d} value={d}>
                      {d === "공통" ? "회장단" : d}
                    </option>
                  ))}
                </select>
              </span>
              {item && <input type="hidden" name={`r${i}_id`} value={item.id} />}
              <input name={`r${i}_name`} maxLength={20} defaultValue={item?.name ?? ""} placeholder="이름" aria-label={`직접 쓰는 직책 ${k + 1} 이름`} />
              <input name={`r${i}_intro`} maxLength={60} defaultValue={item?.intro ?? ""} placeholder="한마디" aria-label={`직접 쓰는 직책 ${k + 1} 한마디`} />
              <input name={`r${i}_photo`} maxLength={300} defaultValue={item?.photoFileId ?? ""} placeholder="드라이브 링크" aria-label={`직접 쓰는 직책 ${k + 1} 사진 링크`} />
            </div>
          );
        })}
        <div className="resource-form-actions">
          <SubmitOnceButton className="button button-dark">{term}기 임원진 한 번에 저장</SubmitOnceButton>
        </div>
      </form>
    </section>
  );
}

export default async function AdminStaff({ searchParams }: { searchParams: Promise<{ msg?: string; error?: string; term?: string; view?: string }> }) {
  const [list, sp] = await Promise.all([
    listStaffForAdmin().catch((error: unknown) => {
      console.warn("[admin:staff] list failed", error instanceof Error ? error.message : error);
      return null;
    }),
    searchParams,
  ]);
  const items = list?.items ?? [];
  const sheets = isSheetsConfigured();
  const sheetLink = sheets ? sheetUrl(await getSheetGid(STAFF_TAB).catch(() => null)) : null;
  const terms = [...new Set([list?.currentTerm ?? 0, ...items.map((s) => s.term)])].filter((t) => t > 0).sort((a, b) => b - a);
  const term = Number(sp.term) > 0 ? Number(sp.term) : (terms[0] ?? 0);
  const own = items.filter((s) => s.term === term);
  const view = pickView(sp.view, ["list", "new"] as const);
  // 한 번에 추가 표의 기수: 고른 기수 → 없으면 현재 기수 → 목록 맨 위
  const bulkTerm = Number(sp.term) > 0 ? Number(sp.term) : list?.currentTerm || terms[0] || 1;
  const groups = STAFF_DEPTS.map((d) => ({ dept: d, members: own.filter((s) => (s.dept || "공통") === d) })).filter((g) => g.members.length > 0);

  return (
    <>
      {/* BL-83: 폰에서는 이 제목 줄(공개 화면 보기 · 시트에서 열기)을 숨긴다 */}
      <header className="admin-top admin-top-desk">
        <div>
          <p className="eyebrow">HIHIGH ADMIN</p>
          <h1>임원진 관리</h1>
        </div>
        <div className="admin-top-actions">
          <a className="status-pill" href="/executives" target="_blank" rel="noopener noreferrer">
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
            지금은 예시 데이터라 추가 · 수정 · 삭제가 저장되지 않아요. 시트를 연결하면 Staff 탭에 저장돼요.
          </div>
        )}
        {!list && (
          <div className="admin-alert" role="alert">
            시트에서 임원진을 읽지 못했어요. 잠시 후 새로고침해 주세요.
          </div>
        )}
        {list && list.invalid > 0 && (
          <div className="admin-alert" role="note">
            시트에 읽지 못한 줄이 {list.invalid}개 있어요(이름 · 직책 · 기수가 비었거나 id가 겹쳐요). [시트에서 열기]로 고쳐 주세요.
          </div>
        )}

        <AdminViewTabs
          base="/admin/staff"
          current={view}
          keep={{ term: sp.term }}
          tabs={[
            { key: "list", label: "목록 · 수정", count: items.length },
            { key: "new", label: "임원 추가" },
          ]}
        />

        {view === "new" && <BulkForm term={bulkTerm} own={items.filter((s) => s.term === bulkTerm)} terms={terms} />}

        {view === "new" && (
        <details className="admin-panel admin-fold">
          <summary>
            <span className="admin-fold-head">
              <h2>한 명씩 추가</h2>
              <small>위 표에 없는 경우(다른 기수 · 순서 지정 등)</small>
            </span>
            <span className="admin-fold-toggle" aria-hidden />
          </summary>
          <div className="admin-fold-body">
          <p className="muted">회장 · 부회장 · 총무처럼 부서가 없는 임원은 부서를 ‘공통(회장단)’으로 골라 주세요. 새 기수는 기수 칸에 숫자만 바꿔 적으면 돼요.</p>
          <form action={saveStaffFormAction} className="resource-form resource-add">
            <Fields term={term} />
            <div className="resource-form-actions">
              <button className="button button-dark" type="submit">
                추가
              </button>
            </div>
          </form>
          </div>
        </details>
        )}

        {view === "list" && terms.length > 0 && (
          <nav className="admin-panel staff-terms" aria-label="기수 고르기">
            {terms.map((t) => (
              <Link key={t} href={`/admin/staff?term=${t}`} className="resource-pill" aria-current={t === term ? "page" : undefined}>
                {t}기 {items.filter((s) => s.term === t).length}명
              </Link>
            ))}
          </nav>
        )}

        {view === "list" && own.length === 0 && term > 0 && (
          <section className="admin-panel">
            <p className="muted">
              {term}기 임원이 아직 없어요. <Link href={`/admin/staff?term=${term}&view=new`}>임원 추가</Link> 탭에서 추가해 주세요.
            </p>
          </section>
        )}

        {view === "list" && groups.map((g) => (
          <details key={g.dept} className="admin-panel resource-folder" open>
            <summary>
              {term}기 {deptLabel(g.dept)} <span className="muted">{g.members.length}명</span>
            </summary>
            <ul className="resource-list">
              {g.members.map((s) => (
                <li key={s.id}>
                  <div className="resource-item">
                    <strong>
                      {s.role} · {s.name}
                    </strong>
                    {!s.active && <span className="tag tag-gray">숨김</span>}
                    {s.photoFileId && <span className="tag">사진</span>}
                    {s.intro && <p className="muted">{s.intro}</p>}
                  </div>
                  <div className="resource-actions">
                    <details className="resource-edit">
                      <summary className="resource-pill">수정</summary>
                      <form action={saveStaffFormAction} className="resource-form">
                        <input type="hidden" name="id" value={s.id} />
                        <Fields item={s} term={term} />
                        <div className="resource-form-actions">
                          <button className="button button-dark" type="submit">
                            저장
                          </button>
                        </div>
                      </form>
                    </details>
                    <form action={setStaffActiveFormAction}>
                      <input type="hidden" name="id" value={s.id} />
                      <input type="hidden" name="term" value={s.term} />
                      <input type="hidden" name="active" value={s.active ? "false" : "true"} />
                      <button className="resource-pill resource-pill-quiet" type="submit" aria-label={`${s.role} ${s.name} ${s.active ? "숨기기" : "다시 보이기"}`}>
                        {s.active ? "숨기기" : "다시 보이기"}
                      </button>
                    </form>
                    <details className="resource-edit faq-delete">
                      <summary className="resource-pill resource-pill-quiet">삭제</summary>
                      <form action={deleteStaffFormAction} className="resource-form">
                        <input type="hidden" name="id" value={s.id} />
                        <input type="hidden" name="term" value={s.term} />
                        <p className="muted">이 임원을 시트에서 완전히 지워요. 되돌릴 수 없어요. 잠깐 내리려면 [숨기기]를 쓰세요.</p>
                        <div className="resource-form-actions">
                          <button className="button button-white danger-link" type="submit" aria-label={`${s.role} ${s.name} 완전히 삭제`}>
                            완전히 삭제
                          </button>
                        </div>
                      </form>
                    </details>
                  </div>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
    </>
  );
}
