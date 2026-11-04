// SCR-A03 사이트 설정 (FN-A06, FN-A07)
import type { Metadata } from "next";
import { getSiteConfig } from "@/lib/repo/config";
import { DEPTS } from "@/lib/schemas/common";
import { revalidateAllAction } from "../activities/actions";
import { saveSettingsFormAction } from "./actions";

export const metadata: Metadata = { title: "사이트 설정", robots: { index: false, follow: false } };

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
      <form action={saveSettingsFormAction} className="admin-content">
        <section className="admin-panel">
          <h2>홈 배너</h2>
          <p className="muted">홈 첫 화면의 문구예요. 저장하면 10분 안에, [사이트에 바로 반영]을 누르면 즉시 바뀌어요.</p>
          <div className="field-grid">
            <label>
              배너 제목 (40자)
              <input name="banner_title" defaultValue={c.banner_title} maxLength={40} />
            </label>
            <label>
              배너 부제 (80자)
              <input name="banner_subtitle" defaultValue={c.banner_subtitle} maxLength={80} />
            </label>
            <label>
              배너 이미지 (드라이브 링크 또는 파일 ID)
              <input name="banner_file_id" defaultValue={c.banner_file_id} />
            </label>
          </div>
        </section>

        <section className="admin-panel">
          <h2>홈 지표</h2>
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
        </section>

        <section className="admin-panel">
          <h2>공지 띠</h2>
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
        </section>

        <section className="admin-panel">
          <h2>이달의 활동왕</h2>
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
        </section>

        <section className="admin-panel">
          <h2>링크 · 공개 범위</h2>
          <div className="field-grid">
            <label>
              활동 신청 사이트 주소
              <input name="apply_url" defaultValue={c.apply_url} required />
            </label>
            <label>
              인스타그램 주소
              <input name="instagram_url" defaultValue={c.instagram_url} placeholder="https://instagram.com/…" />
            </label>
          </div>
          <label className="checkbox-label">
            <input type="checkbox" name="finance_on" defaultChecked={c.finance_on} /> 월별 회비 내역 공개 (총회 승인 후)
          </label>
          <label className="checkbox-label">
            <input type="checkbox" name="voice_on" defaultChecked={c.voice_on} /> 한마디(대나무숲) 받기 (메뉴에 “한마디” 표시, 끄면 제출도 막혀요)
          </label>
        </section>

        <section className="admin-panel">
          <h2>모집 · 지원</h2>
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
              지원서 제출 구글폼 링크
              <input name="recruit_form_url" defaultValue={c.recruit_form_url} placeholder="https://forms.gle/…" />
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
          <p className="muted">모집 페이지의 “모집 소식 미리 받기”로 들어온 이메일은 시트 RecruitAlerts 탭에 쌓여요. 모집을 열 때 그 주소로 안내 메일을 보내고, 모집이 끝나면 탭을 비워 주세요.</p>
        </section>

        <div className="admin-top-actions">
          <button className="button button-dark" type="submit">
            변경사항 저장
          </button>
        </div>
      </form>
    </>
  );
}
