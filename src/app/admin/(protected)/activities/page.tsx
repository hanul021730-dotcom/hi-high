// BL-83: 폰에서는 [삭제됨] 탭 · 부서 버튼(전체 · 부서별)을 숨긴다.
// SCR-A02 활동 검수 (FN-A03 목록, FN-A04 공개 전환, FN-A05 시트에서 열기, FN-P18 인스타그램 링크, FN-A12 쓰기 · 수정으로 이동)
import type { Metadata } from "next";
import Link from "next/link";
import { DeptBadge } from "@/components/common";
import { isSheetsConfigured } from "@/lib/env";
import { formatShortDate } from "@/lib/format";
import { getSheetGid, sheetUrl } from "@/lib/google/sheets";
import { listActivitiesForAdmin } from "@/lib/repo/activities";
import { ACTIVITY_DEPTS, type Dept } from "@/lib/schemas/common";

const ADMIN_DEPT_FILTERS = ["문화부", "봉사부"] as const satisfies readonly (typeof ACTIVITY_DEPTS)[number][];
import { setInstagramUrlFormAction, setPublishedFormAction } from "./actions";

export const metadata: Metadata = { title: "활동 검수", robots: { index: false, follow: false } };

type Tab = "pending" | "published" | "deleted";
/** 예전에 사이트가 자동으로 적던 메모("운영진 화면에서 작성 (날짜)")는 보여 주지 않는다. */
const AUTO_NOTE_RE = /^운영진 화면에서 작성/;
const TAB_LABEL: Record<Tab, string> = { pending: "검수 대기", published: "공개됨", deleted: "삭제됨" };

export default async function AdminActivities({ searchParams }: { searchParams: Promise<{ tab?: string; dept?: string; msg?: string; error?: string }> }) {
  const sp = await searchParams;
  const tab: Tab = sp.tab === "published" || sp.tab === "deleted" ? sp.tab : "pending";
  const dept = (ADMIN_DEPT_FILTERS as readonly string[]).includes(sp.dept ?? "") ? (sp.dept as Dept) : undefined;
  const { items, counts } = await listActivitiesForAdmin({ tab, dept });
  const sheetLink = isSheetsConfigured() ? sheetUrl(await getSheetGid("Activities").catch(() => null)) : null;

  return (
    <>
      <header className="admin-top">
        <div>
          <p className="eyebrow">HIHIGH ADMIN</p>
          <h1>활동 검수</h1>
        </div>
        <div className="admin-top-actions">
          <Link className="review-btn" href="/admin/activities/new">
            활동 쓰기
          </Link>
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
        <div className="filter-row">
          {(Object.keys(TAB_LABEL) as Tab[]).map((t) => (
            <Link key={t} href={`/admin/activities?tab=${t}${dept ? `&dept=${dept}` : ""}`} className={`chip ${tab === t ? "active" : ""}${t === "deleted" ? " only-desk" : ""}`}>
              {TAB_LABEL[t]} {counts[t]}
            </Link>
          ))}
          {/* BL-83: 폰에서는 삭제됨 탭과 부서 버튼을 숨긴다(컴퓨터는 그대로) */}
          <span className="filter-years only-desk">
            <Link href={`/admin/activities?tab=${tab}`} className={`chip ${!dept ? "active" : ""}`}>
              전체
            </Link>
            {ADMIN_DEPT_FILTERS.map((d) => (
              <Link key={d} href={`/admin/activities?tab=${tab}&dept=${d}`} className={`chip ${dept === d ? "active" : ""}`}>
                {d}
              </Link>
            ))}
          </span>
        </div>

        {items.length === 0 ? (
          <div className="admin-panel">
            <p className="muted">{tab === "pending" ? "검수 대기 중인 활동이 없어요. 위의 '활동 쓰기'로 올리거나, 부서장이 구글폼으로 제출하면 여기에 나와요." : "해당하는 활동이 없어요."}</p>
          </div>
        ) : (
          items.map((a) => (
            <article key={a.id} className="admin-panel review-row">
              <div className="review-main">
                <div className="tag-row">
                  <DeptBadge dept={a.dept} />
                  <span className="tag tag-gray">{a.type}</span>
                </div>
                <h2>{a.title}</h2>
                <p className="muted">
                  {formatShortDate(a.date)} · {a.author}
                  {a.participants != null ? ` · ${a.participants}명` : ""} · 제출 {a.createdAt || "—"}
                </p>
                {a.body && <p className="review-body">{a.body.length > 160 ? `${a.body.slice(0, 160)}…` : a.body}</p>}
                {a.note && !AUTO_NOTE_RE.test(a.note) && <p className="muted">메모: {a.note}</p>}
                {/* BL-79: 드라이브 · 공개 화면 링크와 인스타 링크 칸은 [관리]를 눌러야 펼쳐진다(목록을 짧게) */}
                <details className="admin-more">
                  <summary>관리</summary>
                <div className="review-links">
                  {a.folderUrl && (
                    <a href={a.folderUrl} target="_blank" rel="noopener noreferrer" className="review-btn">
                      드라이브 폴더
                    </a>
                  )}
                  {a.published && (
                    <Link href={`/activities/${a.id}`} target="_blank" className="review-btn">
                      공개 화면
                    </Link>
                  )}
                </div>
                {!a.deleted && (
                  <form action={setInstagramUrlFormAction} className="review-instagram">
                    <input type="hidden" name="id" value={a.id} />
                    <input type="hidden" name="tab" value={tab} />
                    <label>
                      인스타그램 게시물 링크 (갤러리 카드에서 연결, 비우면 활동 상세로)
                      <span className="review-instagram-row">
                        <input type="url" name="instagramUrl" defaultValue={a.instagramUrl ?? ""} placeholder="https://www.instagram.com/p/…" maxLength={300} inputMode="url" />
                        <button className="button button-white" type="submit">
                          저장
                        </button>
                      </span>
                    </label>
                  </form>
                )}
                </details>
              </div>
              {!a.deleted && (
                <form action={setPublishedFormAction} className="review-actions">
                  <input type="hidden" name="id" value={a.id} />
                  <input type="hidden" name="tab" value={tab} />
                  {a.published ? (
                    <span className="review-btn-row">
                      <Link href={`/admin/activities/${a.id}`} className="review-btn">
                        글 · 사진 수정
                      </Link>
                      <input type="hidden" name="published" value="false" />
                      <button className="review-btn" type="submit">
                        비공개로
                      </button>
                    </span>
                  ) : (
                    <>
                      <input type="hidden" name="published" value="true" />
                      <label className="checkbox-label">
                        <input type="checkbox" name="faceCheckConfirmed" required /> 사진 속 비동의자 · 외부인 얼굴을 확인했어요
                      </label>
                      <span className="review-btn-row">
                        <Link href={`/admin/activities/${a.id}`} className="review-btn">
                          글 · 사진 수정
                        </Link>
                        <button className="review-btn" type="submit">
                          공개하기
                        </button>
                      </span>
                    </>
                  )}
                </form>
              )}
            </article>
          ))
        )}
      </div>
    </>
  );
}
