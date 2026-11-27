// SCR-A05 한마디 관리 (FN-A09): 범위 탭 · 월 선택 · 숨기기/되살리기 · 메모 · 에이전트용 복사
// BL-72: 글을 가로 세 개씩 카드로(좁은 화면은 두 개 · 한 개), 메모 칸은 한 줄 작게.
import type { Metadata } from "next";
import Link from "next/link";
import { CopyButton } from "@/components/voice/copy-button";
import { VoiceKindChip } from "@/components/voice/kind-chip";
import { isSheetsConfigured } from "@/lib/env";
import { formatMonth, thisMonthKST } from "@/lib/format";
import { getSheetGid, sheetUrl } from "@/lib/google/sheets";
import { buildAgentCopyText, listVoicesForAdmin } from "@/lib/repo/voices";
import { VOICE_TAB, type VoiceScope } from "@/lib/schemas/voice";
import { saveVoiceNoteFormAction, setVoiceHiddenFormAction } from "./actions";

export const metadata: Metadata = { title: "한마디 관리", robots: { index: false, follow: false } };

const SCOPE_LABEL: Record<VoiceScope, string> = { staff: "운영진만", public: "공개" };

export default async function AdminVoice({ searchParams }: { searchParams: Promise<{ scope?: string; month?: string; msg?: string; error?: string }> }) {
  const sp = await searchParams;
  const scope: VoiceScope = sp.scope === "public" ? "public" : "staff";
  const month = /^\d{4}-\d{2}$/.test(sp.month ?? "") ? sp.month! : thisMonthKST();
  const [{ items, counts, months }, copy, sheetLink] = await Promise.all([
    listVoicesForAdmin({ scope, month }),
    buildAgentCopyText(month),
    isSheetsConfigured() ? getSheetGid(VOICE_TAB).then(sheetUrl).catch(() => null) : Promise.resolve(null),
  ]);
  const monthOptions = months.includes(month) ? months : [month, ...months];
  const href = (next: { scope?: VoiceScope; month?: string }) => `/admin/voice?scope=${next.scope ?? scope}&month=${next.month ?? month}`;

  return (
    <>
      {/* BL-83: 폰에서는 이 제목 줄(에이전트용 복사 · 시트에서 열기)을 숨긴다 */}
      <header className="admin-top admin-top-desk">
        <div>
          <p className="eyebrow">HIHIGH ADMIN</p>
          <h1>한마디 관리</h1>
        </div>
        <div className="admin-top-actions">
          <CopyButton text={copy.text} count={copy.count} />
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
          {(["staff", "public"] as VoiceScope[]).map((s) => (
            <Link key={s} href={href({ scope: s })} className={`chip ${scope === s ? "active" : ""}`}>
              {SCOPE_LABEL[s]} {counts[s]}
            </Link>
          ))}
          <span className="filter-years only-desk">
            {monthOptions.map((m) => (
              <Link key={m} href={href({ month: m })} className={`chip ${month === m ? "active" : ""}`}>
                {formatMonth(m)}
              </Link>
            ))}
          </span>
        </div>
        {/* BL-83(폰): 월 칩 대신 연 · 월을 고르는 칸(휴대폰에서는 다이얼이 뜬다). JS 없이 GET 폼 */}
        <form method="get" action="/admin/voice" className="month-pick only-phone">
          <input type="hidden" name="scope" value={scope} />
          <input type="month" name="month" defaultValue={month} min="2024-01" max={thisMonthKST()} aria-label="볼 달 고르기" required />
          <button className="button button-dark" type="submit">
            보기
          </button>
        </form>
        <p className="muted only-desk">
          숨기기 기준: 실명 · 비방 · 연락처 · 광고. 숨긴 글은 벽에서만 사라지고 시트에는 남아요. [에이전트용 복사]는 {formatMonth(month)} 글(숨김 제외, 두 범위 모두)을 텍스트로 묶어요.
        </p>

        {items.length === 0 ? (
          <div className="admin-panel">
            <p className="muted">이달엔 아직 없어요.</p>
          </div>
        ) : (
          <div className="voice-admin-grid">
          {items.map((v) => (
            <article key={v.id} className={`admin-panel voice-row${v.hidden ? " is-hidden" : ""}`}>
              <div className="voice-card-meta">
                <VoiceKindChip kind={v.kind} />
                <span>{v.createdAt}</span>
                {v.hidden && <span className="tag tag-gray">숨김</span>}
                <span className="muted">{v.id}</span>
              </div>
              <p className="voice-row-body">{v.body}</p>
              <form action={saveVoiceNoteFormAction} className="voice-note-form">
                <input type="hidden" name="id" value={v.id} />
                <input type="hidden" name="scope" value={scope} />
                <input type="hidden" name="month" value={month} />
                <input name="note" defaultValue={v.note} maxLength={200} placeholder="메모 (공개 안 됨)" aria-label="운영진 메모" />
                <button className="voice-note-save" type="submit">
                  저장
                </button>
              </form>
              <div className="voice-row-actions">
                <span className="muted">{v.scope === "public" ? "익명 공개 글" : "운영진에게만 보낸 글"}</span>
                <form action={setVoiceHiddenFormAction}>
                  <input type="hidden" name="id" value={v.id} />
                  <input type="hidden" name="scope" value={scope} />
                  <input type="hidden" name="month" value={month} />
                  <input type="hidden" name="hidden" value={v.hidden ? "false" : "true"} />
                  <button className={v.hidden ? "button button-white" : "button button-dark"} type="submit">
                    {v.hidden ? "되살리기" : "숨기기"}
                  </button>
                </form>
              </div>
            </article>
          ))}
          </div>
        )}
        {/* BL-83(폰): 숨기기 기준 설명은 맨 아래에 */}
        <p className="muted admin-foot-note only-phone">숨기기 기준: 실명 · 비방 · 연락처 · 광고. 숨긴 글은 벽에서만 사라지고 시트에는 남아요.</p>
      </div>
    </>
  );
}
