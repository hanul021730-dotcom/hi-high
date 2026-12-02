// SCR-A14 모집 설정 (FN-A18, 2026-11-11): 사이트 설정(SCR-A03)의 '모집 · 지원'을 Recruiting 메뉴로 옮긴 화면.
// 모집 열기 · 기수 · 기간 · 일정 → 모집 안내문(제목 · 본문 + 미리보기) → 지원서 접수 → 다음 모집 소식(카카오톡 채널) → 첫 화면 사진 바로가기.
// BL-70: 네 칸 모두 접고 펼 수 있게(처음엔 펼침), 상태 · 일정 | 안내문, 지원서 접수 | 다음 모집 소식을 반씩 나란히, [모집 페이지 열기] 글씨를 크게.
// 저장은 모집 키만(recruit_* · kakao_channel_url). '모집 페이지 열기'가 켜져 있어도 오늘이 '서류 접수' 기간 밖이면 공개 화면은 모집 중이 아니다.
import type { Metadata } from "next";
import Link from "next/link";
import { AdminFold } from "@/components/admin/admin-fold";
import { RecruitIntroEditor } from "@/components/admin/recruit-intro-editor";
import { todayKST } from "@/lib/format";
import { RECRUIT_STATUS_LABEL, recruitStatus } from "@/lib/recruit-status";
import { getSiteConfig } from "@/lib/repo/config";
import { saveRecruitSettingsFormAction } from "../settings/actions";

export const metadata: Metadata = { title: "모집 설정", robots: { index: false, follow: false } };

export default async function AdminRecruitSettings({ searchParams }: { searchParams: Promise<{ msg?: string; error?: string }> }) {
  const [c, sp] = await Promise.all([getSiteConfig(), searchParams]);
  const status = recruitStatus(c, todayKST());
  const switchedOnButClosed = c.recruit_on && status !== "open";
  return (
    <>
      <header className="admin-top">
        <div>
          <p className="eyebrow">HIHIGH ADMIN</p>
          <h1>모집 설정</h1>
        </div>
        <div className="admin-top-actions">
          <span className="status-pill">지금 공개 화면: {RECRUIT_STATUS_LABEL[status]}</span>
          <a className="status-pill" href="/recruit" target="_blank" rel="noopener noreferrer">
            모집 페이지 보기
          </a>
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
      <form action={saveRecruitSettingsFormAction} className="admin-content">
        <div className="settings-split recruit-split">
        <AdminFold title="모집 상태 · 일정" summary={`${c.recruit_on ? "모집 페이지 열림" : "모집 페이지 닫힘"}${c.recruit_term ? ` · ${c.recruit_term}기` : ""}`} open>
          <label className="checkbox-label recruit-open-toggle">
            <input type="checkbox" name="recruit_on" defaultChecked={c.recruit_on} /> 모집 페이지 열기 (지원서 접수)
          </label>
          <p className="muted">
            켜 두어도 오늘이 접수 일정의 ‘서류 접수’ 기간 밖이면 자동으로 닫혀요(기간 전이면 ‘모집 예정’, 지나면 ‘모집 마감’). 접수를 연장하려면 서류 접수 날짜도 함께 고쳐 주세요.
          </p>
          {switchedOnButClosed && (
            <div className="admin-alert" role="note">
              ‘모집 페이지 열기’가 켜져 있지만 서류 접수 기간이 아니라서 지금 공개 화면은 ‘{RECRUIT_STATUS_LABEL[status]}’으로 보여요.
            </div>
          )}
          <div className="field-grid">
            <label>
              모집 기수
              <input name="recruit_term" defaultValue={c.recruit_term} placeholder="13" maxLength={10} />
            </label>
            <label>
              모집 기간 (60자, 첫 화면에 표시)
              <input name="recruit_period" defaultValue={c.recruit_period} placeholder="3/2(월) ~ 3/13(금)" maxLength={60} />
            </label>
            <label>
              다음 접수 일정 안내 (80자, 모집 기간이 아닐 때 표시)
              <input name="recruit_next_notice" defaultValue={c.recruit_next_notice} placeholder="다음 지원서 접수: 2027년 3월 첫째 주 예정" maxLength={80} />
            </label>
          </div>
          <label>
            {/* 라벨이 세로 줄 배치라 글자 · code를 한 덩어리로 묶는다(세 줄로 갈라지던 것) */}
            <span>
              접수 일정 (한 줄에 하나, <code>단계|기간</code> — 예: 서류 접수|3/2(월)~3/13(금))
            </span>
            <textarea
              name="recruit_schedule"
              defaultValue={c.recruit_schedule}
              rows={4}
              maxLength={600}
              placeholder={"서류 접수|3/2(월)~3/13(금)\n서류 발표|3/16(월)\n면접|3/18(수)~3/20(금)\n최종 발표|3/23(월)"}
            />
          </label>
        </AdminFold>

        <AdminFold title="모집 안내문" summary={c.recruit_title ? c.recruit_title.replace(/\s+/g, " ").slice(0, 24) : "비어 있음"} open>
          <RecruitIntroEditor title={c.recruit_title} body={c.recruit_text} legend={false} />
        </AdminFold>
        </div>

        <div className="settings-split recruit-split">
        <AdminFold title="지원서 접수" summary={c.recruit_form_url ? "구글폼으로 받는 중" : "사이트에서 바로 받기"} open>
          <div className="field-grid">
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
          </div>
          <p className="muted">
            지원서는 사이트 안에서 바로 받아요(파일은 비공개 저장소 S3 + 시트 Applicants + 알림 메일). 파일은 <Link href="/admin/applicants">지원자 관리</Link>에서 내려받을 수 있고, 드라이브 지원서 폴더를
            넣어 두면 접수될 때마다 그 폴더의 “○○기” 폴더로 자동 복사돼요(1~2분 걸릴 수 있어요). 구글폼 링크를 넣으면 그동안은 폼으로만 받아요(업로드 장애 때 폴백).
          </p>
        </AdminFold>

        <AdminFold title="다음 모집 소식" summary={c.kakao_channel_url ? "카카오톡 채널 연결됨" : "카카오톡 채널 없음"} open>
          <label>
            카카오톡 채널 친구 추가 링크 (메인 하단 · 모집 페이지의 ‘카카오톡 채널 추가하기’ 버튼, 비우면 모집 상태 안내만 보여요)
            <input name="kakao_channel_url" type="url" defaultValue={c.kakao_channel_url} placeholder="http://pf.kakao.com/_xxxxxx" maxLength={300} />
          </label>
          <p className="muted">모집 시작 공지는 카카오톡 채널 관리자센터에서 친구들에게 직접 보내 주세요. 사이트는 채널로 연결만 해요.</p>
        </AdminFold>
        </div>

        <div className="admin-top-actions admin-savebar">
          <button className="button button-dark" type="submit">
            모집 설정 저장
          </button>
        </div>
      </form>
    </>
  );
}
