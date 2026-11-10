// SCR-A03 사이트 설정 (FN-A06, FN-A07)
// BL-54: 자주 안 바꾸는 4칸(소개 문구 · 홈 지표 · 공지 띠 · 이달의 활동왕)은 눌러서 여는 칸(<details>, 접힌 채로도 지금 값 한 줄),
// 맨 위 구간 바로 가기 칩(SettingsChips) · 바뀐 칸이 있을 때 화면 아래에 붙는 저장 줄(SettingsSaveBar). 접힌 칸의 값도 그대로 함께 저장된다.
import type { Metadata } from "next";
import { SettingsChips, SettingsSaveBar } from "@/components/admin/settings-guide";
import { getSiteConfig } from "@/lib/repo/config";
import { DEPTS } from "@/lib/schemas/common";
import { revalidateAllAction } from "../activities/actions";
import { saveSettingsFormAction } from "./actions";

export const metadata: Metadata = { title: "사이트 설정", robots: { index: false, follow: false } };

const FORM_ID = "settings-form";
const SECTIONS = [
  { id: "set-intro", label: "소개 문구" },
  { id: "set-stats", label: "홈 지표" },
  { id: "set-notice", label: "공지 띠" },
  { id: "set-mvp", label: "이달의 활동왕" },
  { id: "set-links", label: "링크 · 공개 범위" },
  { id: "set-recruit", label: "모집 · 지원" },
];
const short = (s: string, n = 28) => (s.length > n ? `${s.slice(0, n)}…` : s);

/** 접힌 칸 제목 옆 요약 */
function Fold({ id, title, summary, children }: { id: string; title: string; summary: string; children: React.ReactNode }) {
  return (
    <details id={id} className="admin-panel admin-fold">
      <summary>
        <span className="admin-fold-head">
          <h2>{title}</h2>
          <small>{summary}</small>
        </span>
        <span className="admin-fold-toggle" aria-hidden />
      </summary>
      <div className="admin-fold-body">{children}</div>
    </details>
  );
}

export default async function AdminSettings({ searchParams }: { searchParams: Promise<{ msg?: string; error?: string }> }) {
  const [c, sp] = await Promise.all([getSiteConfig(), searchParams]);
  return (
    <>
      <header className="admin-top">
        <div>
          <p className="eyebrow">HIHIGH ADMIN</p>
          <h1>사이트 설정</h1>
        </div>
        <div className="admin-top-actions">
          <form action={revalidateAllAction}>
            <button className="button button-white" type="submit">
              사이트에 바로 반영
            </button>
          </form>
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
      <form id={FORM_ID} action={saveSettingsFormAction} className="admin-content">
        <SettingsChips sections={SECTIONS} />
        <Fold id="set-intro" title="About HI-HIGH 소개 문구" summary={c.about_text ? short(c.about_text.replace(/s+/g, " ")) : "비어 있음"}>
          <p className="muted">홈 About HI-HIGH(스크롤하면 글자가 차례로 채워지는 문단)와 소개 페이지에 나와요. 빈 줄로 문단을 나누면 홈에는 첫 문단만 나와요. 저장하면 10분 안에, [사이트에 바로 반영]을 누르면 즉시 바뀌어요.</p>
          <label>
            소개 문구 (4000자)
            <textarea name="about_text" rows={5} maxLength={4000} defaultValue={c.about_text} />
          </label>
        </Fold>

        <Fold
          id="set-stats"
          title="홈 지표"
          summary={[c.founded_year ? `${c.founded_year}년 시작` : "", c.current_term ? `${c.current_term}기` : "", `활동 회원 ${c.member_count}명`].filter(Boolean).join(" · ")}
        >
          <p className="muted">홈의 운영 기간 · 운영 기수 · 현재 활동 회원 · 누적 활동 회원에 나와요. 운영 기간은 시작 연도로 자동 계산해요. 누적 활동 회원을 비워 두면 기수별 인원을 더한 값이 나오고, 둘 다 없으면 &lsquo;집계 중&rsquo;으로 나와요.</p>
          <div className="field-grid">
            <label>
              운영 시작 연도
              <input name="founded_year" type="number" min={1900} max={2100} defaultValue={c.founded_year || ""} placeholder="2021" />
            </label>
            <label>
              운영 기수 (지금 기수, 임원진 페이지의 현재 기수와 같아요)
              <input name="current_term" type="number" min={0} max={999} defaultValue={c.current_term || ""} placeholder="12" />
            </label>
            <label>
              현재 활동 회원 (명)
              <input name="member_count" type="number" min={0} max={999} defaultValue={c.member_count} />
            </label>
            <label>
              누적 활동 회원 (명, 비워 두면 기수별 인원 합계)
              <input name="total_member_count" type="number" min={0} max={99999} defaultValue={c.total_member_count || ""} placeholder="비워 두면 자동 합계" />
            </label>
          </div>
          <label>
            기수별 인원 (1기부터 쉼표로, 홈 그래프에 쓰여요)
            <textarea name="term_member_counts" rows={2} maxLength={400} defaultValue={c.term_member_counts} placeholder="38, 57, 97, 85, 95, 107, 131, 133, 138, 144, 156, 170" />
          </label>
        </Fold>

        <Fold id="set-notice" title="공지 띠" summary={c.notice_on ? `켜짐 · ${short(c.notice_text || "문구 없음", 24)}` : "꺼짐"}>
          <label className="checkbox-label">
            <input type="checkbox" name="notice_on" defaultChecked={c.notice_on} /> 공지 띠 켜기
          </label>
          <div className="field-grid">
            <label>
              공지 문구 (60자)
              <input name="notice_text" defaultValue={c.notice_text} maxLength={60} />
            </label>
            <label>
              공지 링크 (https)
              <input name="notice_url" defaultValue={c.notice_url} placeholder="https://" />
            </label>
          </div>
        </Fold>

        <Fold id="set-mvp" title="이달의 활동왕" summary={c.mvp_month && c.mvp_name ? `${c.mvp_month} · ${c.mvp_name}${c.mvp_dept ? ` (${c.mvp_dept})` : ""}` : "비어 있음 — 홈에서 숨김"}>
          <p className="muted">공개 동의를 받은 이름만 적어요. 달 · 이름이 비면 홈에서 숨겨져요.</p>
          <div className="field-grid">
            <label>
              달 (YYYY-MM)
              <input name="mvp_month" defaultValue={c.mvp_month} placeholder="2026-10" />
            </label>
            <label>
              이름
              <input name="mvp_name" defaultValue={c.mvp_name} maxLength={20} />
            </label>
            <label>
              부서
              <select name="mvp_dept" defaultValue={c.mvp_dept}>
                <option value="">선택</option>
                {DEPTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <label>
              이유 (60자)
              <input name="mvp_reason" defaultValue={c.mvp_reason} maxLength={60} />
            </label>
          </div>
        </Fold>

        <section id="set-links" className="admin-panel">
          <h2 tabIndex={-1}>링크 · 공개 범위</h2>
          <div className="field-grid">
            <label>
              활동 신청 사이트 주소
              <input name="apply_url" defaultValue={c.apply_url} required />
            </label>
            <label>
              인스타그램 주소
              <input name="instagram_url" defaultValue={c.instagram_url} placeholder="https://instagram.com/…" />
            </label>
            <label>
              네이버 카페 주소 (모든 화면 아래 CONTACT 칸, 비우면 문의 이메일이 나와요)
              <input name="cafe_url" defaultValue={c.cafe_url} placeholder="https://cafe.naver.com/…" />
            </label>
          </div>
          <label className="checkbox-label">
            <input type="checkbox" name="finance_on" defaultChecked={c.finance_on} /> 월별 회비 내역 공개 (총회 승인 후)
          </label>
          <label className="checkbox-label">
            <input type="checkbox" name="voice_on" defaultChecked={c.voice_on} /> 한마디(대나무숲) 받기 (메뉴에 “한마디” 표시, 끄면 제출도 막혀요)
          </label>
          <label className="checkbox-label">
            <input type="checkbox" name="notices_on" defaultChecked={c.notices_on} /> 공지사항 게시판 열기 (커뮤니티 메뉴에 “공지사항” 표시 · 운영진 화면에서 글쓰기. 끄면 메뉴와 공개 화면에서 사라지고 글은 그대로 보관돼요)
          </label>
        </section>

        <section id="set-recruit" className="admin-panel">
          <h2 tabIndex={-1}>모집 · 지원</h2>
          <label className="checkbox-label">
            <input type="checkbox" name="recruit_on" defaultChecked={c.recruit_on} /> 모집 페이지 열기 (메뉴에 “모집” 표시)
          </label>
          <div className="field-grid">
            <label>
              모집 기수
              <input name="recruit_term" defaultValue={c.recruit_term} placeholder="13" maxLength={10} />
            </label>
            <label>
              모집 기간 (60자)
              <input name="recruit_period" defaultValue={c.recruit_period} placeholder="3/2(월) ~ 3/13(금)" maxLength={60} />
            </label>
            <label>
              지원서 양식 파일 링크
              <input name="recruit_file_url" defaultValue={c.recruit_file_url} placeholder="https://drive.google.com/…" />
            </label>
            <label>
              지원서 제출 구글폼 링크 (폴백 — 비워 두면 사이트 안 제출)
              <input name="recruit_form_url" defaultValue={c.recruit_form_url} placeholder="https://forms.gle/…" />
            </label>
            <label>
              접수 알림 메일 (지원서가 들어오면 이 주소로)
              <input name="recruit_notify_email" type="email" defaultValue={c.recruit_notify_email} placeholder="hihigh0909@naver.com" maxLength={120} />
            </label>
            <label>
              드라이브 지원서 폴더 (링크 또는 ID — 공용 계정 드라이브의 recruit 폴더)
              <input name="recruit_folder_id" defaultValue={c.recruit_folder_id} placeholder="https://drive.google.com/drive/folders/…" />
            </label>
            <label>
              다음 접수 일정 안내 (80자, 마감 상태와 알림 메일에 표시)
              <input name="recruit_next_notice" defaultValue={c.recruit_next_notice} placeholder="다음 지원서 접수: 2027년 3월 첫째 주 예정" maxLength={80} />
            </label>
          </div>
          <label>
            모집 안내문 (빈 줄로 문단 구분)
            <textarea name="recruit_text" defaultValue={c.recruit_text} rows={5} maxLength={1000} />
          </label>
          <label>
            접수 일정 (한 줄에 하나, <code>단계|기간</code> — 예: 서류 접수|3/2(월)~3/13(금))
            <textarea name="recruit_schedule" defaultValue={c.recruit_schedule} rows={4} maxLength={600} placeholder={"서류 접수|3/2(월)~3/13(금)\n서류 발표|3/16(월)\n면접|3/18(수)~3/20(금)\n최종 발표|3/23(월)"} />
          </label>
          <p className="muted">지원서는 사이트 안에서 바로 받아요(파일은 비공개 저장소 S3 + 시트 Applicants + 알림 메일). 파일은 운영진 화면 “지원자”에서 내려받을 수 있고, 드라이브 지원서 폴더를 넣어 두면 접수될 때마다 그 폴더의 “○○기” 폴더로 자동 복사돼요(1~2분 걸릴 수 있어요). 구글폼 링크를 넣으면 그동안은 폼으로만 받아요(업로드 장애 때 폴백).</p>
          <p className="muted">모집 페이지의 “모집 소식 미리 받기”로 들어온 이메일은 시트 RecruitAlerts 탭에 쌓여요. 모집을 열 때 그 주소로 안내 메일을 보내고, 모집이 끝나면 탭을 비워 주세요.</p>
        </section>

        <div className="admin-top-actions">
          <button className="button button-dark" type="submit">
            변경사항 저장
          </button>
        </div>
        <SettingsSaveBar formId={FORM_ID} />
      </form>
    </>
  );
}
