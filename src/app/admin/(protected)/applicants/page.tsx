// SCR-A07 지원자 관리 (FN-A11): 기수 · 상태 탭 · 행(접수 시각 · 이름 · 연락처 · 파일 · 상태 · 메모) · CSV · 보관 6개월 안내(맨 아래). 캐시 없음.
// BL-70: 상태는 확인 필요(방금 들어옴) · 문제 있음 · 이상 없음 세 가지, 메모는 카드 안에 글로 보여 준다, 자동 삭제는 하지 않는다.
import type { Metadata } from "next";
import Link from "next/link";
import { isSheetsConfigured } from "@/lib/env";
import { todayKST } from "@/lib/format";
import { getSheetGid, sheetUrl } from "@/lib/google/sheets";
import { isDriveCopyEnabled, listApplicantsForAdmin } from "@/lib/repo/applicants";
import { getRawConfig, getSiteConfig } from "@/lib/repo/config";
import { addMonths, APPLICANT_STATUS_LABEL, APPLICANT_STATUSES, APPLICANT_TAB, parseSchedule, RETENTION_MONTHS, scheduleEndDate, type ApplicantStatus } from "@/lib/schemas/applicant";
import { copyApplicantToDriveFormAction, purgeApplicantsFormAction, saveApplicantFormAction, saveApplicantNoteFormAction, deleteApplicantFormAction } from "./actions";
import { DeleteApplicantButton } from "@/components/admin/delete-applicant-button";

/** 시트에서 온 값이라 드라이브 주소일 때만 링크로 쓴다. */
const isDriveLink = (url: string) => /^https:\/\/(drive|docs)\.google\.com\//.test(url);

export const metadata: Metadata = { title: "지원자 관리", robots: { index: false, follow: false } };

type Filter = ApplicantStatus | "all";

export default async function AdminApplicants({ searchParams }: { searchParams: Promise<{ term?: string; status?: string; msg?: string; error?: string }> }) {
  const [sp, config, raw] = await Promise.all([searchParams, getSiteConfig(), getRawConfig()]);
  const status: Filter = (APPLICANT_STATUSES as readonly string[]).includes(sp.status ?? "") ? (sp.status as ApplicantStatus) : "all";
  const requestedTerm = (sp.term ?? "").trim();
  const first = await listApplicantsForAdmin({ term: requestedTerm || config.recruit_term, status });
  const term = requestedTerm || config.recruit_term || first.terms[0] || "";
  const data = term === (requestedTerm || config.recruit_term) ? first : await listApplicantsForAdmin({ term, status });
  const terms = data.terms.includes(term) || !term ? data.terms : [term, ...data.terms];
  const sheetLink = isSheetsConfigured() ? sheetUrl(await getSheetGid(APPLICANT_TAB).catch(() => null)) : null;
  const total = data.counts.received + data.counts.issue + data.counts.ok;
  // 드라이브 복사(FN-P15a): Apps Script 창구가 연결돼 있고 설정에 지원서 폴더가 있을 때만
  const driveCopy = await isDriveCopyEnabled();
  const driveFolderLink = config.recruit_folder_id ? `https://drive.google.com/drive/folders/${config.recruit_folder_id}` : null;
  const href = (next: { term?: string; status?: Filter }) => `/admin/applicants?term=${encodeURIComponent(next.term ?? term)}&status=${next.status ?? status}`;

  // 보관 기한: 현재 모집 기수는 (모집 닫힘 + 일정 종료일 + 6개월) 뒤에 삭제할 수 있고, 지난 기수는 항상. 자동으로 지우지는 않는다.
  const today = todayKST();
  const isCurrent = term === config.recruit_term;
  const endDate = isCurrent ? scheduleEndDate(parseSchedule(config.recruit_schedule, today)) : null;
  const purgeDate = endDate ? addMonths(endDate, RETENTION_MONTHS) : null;
  const purged = (raw[`recruit_purged_${term}`] ?? "").trim().toUpperCase() === "TRUE";
  const purgeDue = term !== "" && !purged && (!isCurrent || (!config.recruit_on && (!purgeDate || purgeDate <= today)));

  return (
    <>
      <header className="admin-top">
        <div>
          <p className="eyebrow">HIHIGH ADMIN</p>
          <h1>지원자 관리</h1>
        </div>
        <div className="admin-top-actions">
          {term && total > 0 && (
            <a className="status-pill" href={`/admin/applicants/export?term=${encodeURIComponent(term)}`}>
              CSV 내보내기 ↓
            </a>
          )}
          {driveFolderLink && (
            <a className="status-pill" href={driveFolderLink} target="_blank" rel="noopener noreferrer">
              드라이브 지원서 폴더
            </a>
          )}
          {sheetLink && (
            <a className="status-pill only-desk" href={sheetLink} target="_blank" rel="noopener noreferrer">
              시트에서 열기
            </a>
          )}
        </div>
      </header>
      {!driveCopy && total > 0 && (
        <div className="admin-message" role="status">
          드라이브 자동 복사가 꺼져 있어요. {config.recruit_folder_id ? "드라이브 저장 창구(Apps Script) 연결이 필요해요." : "사이트 설정에 드라이브 지원서 폴더를 넣어 주세요."} 지원서는 아래 [지원서 내려받기]로 받을 수 있어요.
        </div>
      )}
      {sp.msg && (
        <div className="admin-message" role="status">
          {sp.msg}
        </div>
      )}
      {(sp.error || data.error) && (
        <div className="admin-alert" role="alert">
          {sp.error ?? data.error}
        </div>
      )}
      <div className="admin-content">
        <div className="filter-row">
          <span className="filter-years">
            {terms.map((t) => (
              <Link key={t} href={href({ term: t, status: "all" })} className={`chip ${term === t ? "active" : ""}`}>
                {t}기
              </Link>
            ))}
            {terms.length === 0 && <span className="muted">아직 접수된 기수가 없어요.</span>}
          </span>
          <Link href={href({ status: "all" })} className={`chip ${status === "all" ? "active" : ""}`}>
            전체 {total}
          </Link>
          {APPLICANT_STATUSES.map((s) => (
            <Link key={s} href={href({ status: s })} className={`chip ${status === s ? "active" : ""}`}>
              {APPLICANT_STATUS_LABEL[s]} {data.counts[s]}
            </Link>
          ))}
        </div>

        <p className="applicant-legend muted">
          <b>확인 필요</b> 방금 들어와 아직 안 본 지원서 · <b>문제 있음</b> 확인했는데 문제가 있는 지원서 · <b>검토 완료</b> 확인 끝, 문제 없는 지원서
        </p>

        {data.items.length === 0 ? (
          <div className="admin-panel">
            <p className="muted">{term ? "이 조건에 맞는 지원자가 없어요." : "지원서가 들어오면 여기에 보여요."}</p>
          </div>
        ) : (
          data.items.map((a) => (
            <article key={a.id} className={`admin-panel applicant-row${a.purged ? " is-purged" : ""}`}>
              {/* BL-83(폰): 상태 · [지원서 내려받기]를 맨 위 줄로, 접수 번호 · 드라이브에서 열기 · 삭제는 숨김(컴퓨터는 그대로) */}
              <div className="applicant-head">
                <span className="muted">{a.submittedAt}</span>
                <strong>{a.purged ? "(삭제됨)" : a.name}</strong>
                <span>{a.contact}</span>
                <span className={`tag applicant-status ${a.status === "ok" ? "tag-green" : a.status === "issue" ? "tag-warn" : "tag-gray"}`}>{APPLICANT_STATUS_LABEL[a.status]}</span>
                {a.fileId && (
                  <a className="text-link applicant-file" href={`/admin/applicants/file/${a.id}`}>
                    지원서 내려받기 ↓
                  </a>
                )}
                {a.fileId && isDriveLink(a.driveUrl) && (
                  <a className="text-link only-desk" href={a.driveUrl} target="_blank" rel="noopener noreferrer">
                    드라이브에서 열기
                  </a>
                )}
                {a.fileId && !isDriveLink(a.driveUrl) && driveCopy && (
                  <form action={copyApplicantToDriveFormAction}>
                    <input type="hidden" name="id" value={a.id} />
                    <input type="hidden" name="term" value={term} />
                    <input type="hidden" name="status_filter" value={status} />
                    <button className="resource-pill" type="submit">
                      드라이브로 복사
                    </button>
                  </form>
                )}
                <span className="muted applicant-id only-desk">{a.id}</span>
                <span className="only-desk">
                  <DeleteApplicantButton action={deleteApplicantFormAction} id={a.id} name={a.purged ? "" : a.name} term={term} statusFilter={status} hasDriveCopy={isDriveLink(a.driveUrl)} />
                </span>
              </div>
              {/* BL-83: 메모는 [메모] 버튼을 눌러야 펼쳐진다(카드가 길어지지 않게). 메모 삭제는 따로 둔 빈 폼(form 속성)으로 보낸다 — 폼 안에 폼을 둘 수 없어서 */}
              <form id={`memo-del-${a.id}`} action={saveApplicantNoteFormAction} hidden>
                <input type="hidden" name="id" value={a.id} />
                <input type="hidden" name="term" value={term} />
                <input type="hidden" name="status_filter" value={status} />
                <input type="hidden" name="note" value="" />
              </form>
              {/* BL-81: 상태 · 메모를 한 폼으로 묶고 [저장] 하나 */}
              <form action={saveApplicantFormAction} className="applicant-forms">
                <input type="hidden" name="id" value={a.id} />
                <input type="hidden" name="term" value={term} />
                <input type="hidden" name="status_filter" value={status} />
                <input type="hidden" name="prev_status" value={a.status} />
                <input type="hidden" name="prev_note" value={a.note} />
                <select name="status" defaultValue={a.status} aria-label="상태">
                  {APPLICANT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {APPLICANT_STATUS_LABEL[s]}
                    </option>
                  ))}
                </select>
                <details className="applicant-memo">
                  <summary className={`resource-pill${a.note ? "" : " resource-pill-quiet"}`}>{a.note ? "메모 있음" : "메모"}</summary>
                  <div className="applicant-memo-body">
                    {a.note && (
                      <div className="applicant-note">
                        <p>
                          <b>메모</b> {a.note}
                        </p>
                        <button className="applicant-note-delete" type="submit" form={`memo-del-${a.id}`} aria-label={`${a.purged ? "" : a.name} 메모 삭제`}>
                          메모 삭제
                        </button>
                      </div>
                    )}
                    <input name="note" defaultValue={a.note} maxLength={200} placeholder="메모 (예: 면접 3/18 14:00)" aria-label="운영진 메모" />
                  </div>
                </details>
                <button className="button button-white" type="submit">
                  저장
                </button>
              </form>
            </article>
          ))
        )}

        {term && (
          <section className={`applicants-retention${purgeDue ? " is-due" : ""}`} aria-label="지원서 보관 기한">
            {purged ? (
              <p className="muted">
                {term}기 지원서 파일과 이름 · 연락처 · 링크는 지웠어요. 행은 통계용으로 남아 있어요({data.purged}건).
              </p>
            ) : (
              <p className="muted">
                <b>보관 기한 {RETENTION_MONTHS}개월</b> — 활동 중에도 볼 수 있게 모집 종료 후 {RETENTION_MONTHS}개월 동안 보관하고, 사이트가 알아서 지우지는 않아요. {purgeDate && !purgeDue ? `삭제는 ${purgeDate} 이후에 아래에서 직접 할 수 있어요.` : ""}
              </p>
            )}
            {purgeDue && (
              <details className="applicants-purge-details">
                <summary>{term}기 지원서 삭제하기</summary>
                <p className="muted">버튼을 누르면 ① 저장소(S3)의 {term}기 지원서 파일 삭제 ② 시트의 이름 · 연락처 · 파일 링크 비우기 ③ 드라이브 지원서 폴더의 “{term}기” 폴더를 휴지통으로 ④ 완료 표시(Config recruit_purged_{term})가 한 번에 돼요. 되돌릴 수 없으니 합격자 입부 처리가 끝났는지 먼저 확인해 주세요. 끝나면 드라이브 휴지통도 비워 주세요.</p>
                <form action={purgeApplicantsFormAction}>
                  <input type="hidden" name="term" value={term} />
                  <input type="hidden" name="status_filter" value={status} />
                  <button className="button button-dark" type="submit">
                    {term}기 지원서 {total - data.purged}건 삭제
                  </button>
                </form>
              </details>
            )}
          </section>
        )}
      </div>
    </>
  );
}
