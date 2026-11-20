// SCR-A03 사이트 설정 (FN-A06, FN-A07)
// BL-54: 자주 안 바꾸는 2칸(소개 문구 · 홈 지표)은 좌우 반씩 나란히, 눌러서 여는 칸(<details>, 접힌 채로도 지금 값 한 줄),
// 맨 위 구간 바로 가기 칩(SettingsChips) · 바뀐 칸이 있을 때 화면 아래에 붙는 저장 줄(SettingsSaveBar). 접힌 칸의 값도 그대로 함께 저장된다.
// BL-74: 후기 관리(옛 SCR-A09 /admin/reviews)를 이 화면의 접는 칸으로 옮김 — 후기(왼쪽) · 링크 · 기능 on/off(오른쪽). 후기 칸의 추가 · 내리기는 자기 폼이라
//   설정 <form>을 그 앞에서 닫고, 링크 칸 입력은 form 속성으로 설정 폼에 묶는다(폼 안에 폼을 둘 수 없어서).
// BL-68: 공지 띠 삭제 · 링크 · 기능 on/off 라벨만 · 모집 안내는 한 줄.
// 2026-11-16 병합: 모집 칸은 모집 설정(SCR-A14)으로 옮김 · 이달의 활동왕 삭제(친구 레포 v4.46 · v4.58).
import type { Metadata } from "next";
import Link from "next/link";
import { AdminFold as Fold } from "@/components/admin/admin-fold";
import { SettingsChips, SettingsSaveBar } from "@/components/admin/settings-guide";
import { getSiteConfig } from "@/lib/repo/config";
import { listReviewsForAdmin } from "@/lib/repo/reviews";
import { REVIEW_KINDS, reviewCaption } from "@/lib/schemas/review";
import { addReviewFormAction, deleteReviewFormAction } from "../reviews/actions";
import { revalidateAllAction } from "../activities/actions";
import { saveSettingsFormAction } from "./actions";

export const metadata: Metadata = { title: "사이트 설정", robots: { index: false, follow: false } };

const FORM_ID = "settings-form";
const SECTIONS = [
  { id: "set-intro", label: "소개 문구" },
  { id: "set-stats", label: "홈 지표" },
  { id: "set-reviews", label: "후기" },
  { id: "set-links", label: "링크 · 기능 on/off" },
];
const short = (s: string, n = 28) => (s.length > n ? `${s.slice(0, n)}…` : s);

export default async function AdminSettings({ searchParams }: { searchParams: Promise<{ msg?: string; error?: string; from?: string }> }) {
  const [c, sp, reviews] = await Promise.all([
    getSiteConfig(),
    searchParams,
    listReviewsForAdmin().catch((error: unknown) => {
      console.warn("[admin:settings] reviews list failed", error);
      return null;
    }),
  ]);
  const reviewItems = reviews?.items ?? [];
  const reviewShown = reviewItems.filter((r) => !r.hidden && r.kind).length;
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
      <div className="admin-content">
        <SettingsChips sections={SECTIONS} />
        <form id={FORM_ID} action={saveSettingsFormAction}>
        <div className="settings-split">
          <Fold id="set-intro" title="About HI-HIGH 소개 문구" summary={c.about_text ? short(c.about_text.replace(/\s+/g, " ")) : "비어 있음"}>
            <p className="muted">홈에 뜨는 소개 문구. 첫 문단만 반영되며, 작성 후 하단에 [사이트에 바로 반영]을 눌러주세요.</p>
            <label>
              소개 문구 (4000자)
              <textarea name="about_text" rows={8} maxLength={4000} defaultValue={c.about_text} />
            </label>
          </Fold>

          <Fold id="set-stats" title="홈 지표" summary={[c.founded_year ? `${c.founded_year}년 시작` : "", c.current_term ? `${c.current_term}기` : "", `활동 회원 ${c.member_count}명`].filter(Boolean).join(" · ")}>
            <div className="field-grid">
              <label>
                운영 시작 연도
                <input name="founded_year" type="number" min={1900} max={2100} defaultValue={c.founded_year || ""} placeholder="2021" />
              </label>
              <label>
                운영 기수
                <input name="current_term" type="number" min={0} max={999} defaultValue={c.current_term || ""} placeholder="12" />
              </label>
              <label>
                현재 활동 회원 (명)
                <input name="member_count" type="number" min={0} max={999} defaultValue={c.member_count} />
              </label>
              <label>
                누적 활동 회원 (숫자 아니어도 돼요, 비우면 기수별 인원 합계)
                <input name="total_member_count" maxLength={20} defaultValue={c.total_member_count} placeholder="1,300+" />
              </label>
            </div>
            <label>
              기수별 인원 (1기부터 쉼표로, 홈 그래프에 쓰여요)
              <textarea name="term_member_counts" rows={2} maxLength={400} defaultValue={c.term_member_counts} placeholder="38, 57, 97, 85, 95, 107, 131, 133, 138, 144, 156, 170" />
            </label>
          </Fold>
        </div>
        </form>

        <div className="settings-split settings-split-links">
          <Fold id="set-reviews" title="후기" summary={reviews ? `홈에 ${reviewShown}개 공개${reviewItems.length > reviewShown ? ` · 안 보임 ${reviewItems.length - reviewShown}개` : ""}` : "시트를 읽지 못했어요"} open={sp.from === "reviews"}>
            <p className="muted">홈 ‘함께한 사람들의 이야기’ 띠에 봉사 · 버킷 두 줄로 흘러가요. 활동에 참여한 사람의 후기를 적어 주세요(단톡방 · 설문에서 받은 것). 추가 · 삭제는 누르면 바로 반영돼요(아래 [변경사항 저장]과 따로). 삭제는 시트에서 지워져 되돌릴 수 없어요. 이름은 가려서 적어 주세요(예: 민**).</p>
            <form action={addReviewFormAction} className="review-add-form">
              <div className="review-add-row kind-row">
                <select name="kind" defaultValue="봉사" aria-label="활동 종류">
                  {REVIEW_KINDS.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
                <input name="activity" maxLength={40} placeholder="활동 이름 (예: 연탄 나눔, 선택)" aria-label="활동 이름 (선택)" />
              </div>
              <div className="review-add-row name-row">
                <input name="name" required maxLength={7} placeholder="이름 (민**)" aria-label="이름 (가려서)" />
                <input name="term" type="number" min={1} max={99} placeholder="기수 (선택)" aria-label="기수 (선택)" />
              </div>
              <textarea name="body" required minLength={10} maxLength={300} rows={2} placeholder="후기 (10~300자)" aria-label="후기" />
              <button className="button button-dark" type="submit">
                후기 추가
              </button>
            </form>
            {[...REVIEW_KINDS.map((k) => ({ key: k, title: `${k} 활동`, list: reviewItems.filter((r) => r.kind === k), legacy: false })), { key: "legacy", title: "예전 부서 후기", list: reviewItems.filter((r) => !r.kind), legacy: true }]
              .filter((g) => !g.legacy || g.list.length > 0)
              .map((g) => (
                <div key={g.key} className="review-dept">
                  <h3>
                    {g.title} <span className="muted">{g.legacy ? "홈에 안 나와요" : `${g.list.filter((r) => !r.hidden).length}개 공개`}</span>
                  </h3>
                  {g.list.length === 0 ? (
                    <p className="muted">아직 없어요.</p>
                  ) : (
                    <ul>
                      {g.list.map((r) => (
                        <li key={r.id} className={r.hidden ? "is-hidden" : undefined}>
                          <p>
                            <b>{r.name}</b>{" "}
                            <span className="muted">
                              {g.legacy ? `${r.term}기 ${r.dept ?? ""}` : reviewCaption(r)}
                              {r.hidden ? " · 내림" : ""}
                            </span>{" "}
                            {r.body}
                          </p>
                          <details className="review-delete">
                            <summary className="review-toggle">삭제</summary>
                            <form action={deleteReviewFormAction}>
                              <input type="hidden" name="id" value={r.id} />
                              <button className="review-toggle danger" type="submit" aria-label={`${r.name} 후기 완전히 삭제`}>
                                완전히 삭제
                              </button>
                            </form>
                          </details>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
          </Fold>

        <section id="set-links" className="admin-panel">
          <h2 tabIndex={-1}>링크 · 기능 on/off</h2>
          <div className="field-grid">
            <label>
              활동 신청 사이트 주소
              <input form={FORM_ID} name="apply_url" defaultValue={c.apply_url} required />
            </label>
            <label>
              인스타그램 주소
              <input form={FORM_ID} name="instagram_url" defaultValue={c.instagram_url} placeholder="https://instagram.com/…" />
            </label>
            <label>
              네이버 카페 주소 (모든 화면 아래 CONTACT 칸, 비우면 문의 이메일이 나와요)
              <input form={FORM_ID} name="cafe_url" defaultValue={c.cafe_url} placeholder="https://cafe.naver.com/…" />
            </label>
          </div>
          <div className="settings-toggles">
            <label className="checkbox-label">
              <input form={FORM_ID} type="checkbox" name="finance_on" defaultChecked={c.finance_on} /> 월별 회비 내역 공개
            </label>
            <label className="checkbox-label">
              <input form={FORM_ID} type="checkbox" name="voice_on" defaultChecked={c.voice_on} /> 한마디(대나무숲) 받기
            </label>
            <label className="checkbox-label">
              <input form={FORM_ID} type="checkbox" name="notices_on" defaultChecked={c.notices_on} /> 공지사항 게시판 열기
            </label>
          </div>
        </section>
        </div>

        <p className="settings-recruit-note">
          모집 설정은 Recruiting 메뉴에서 설정하세요. <Link href="/admin/recruit-settings">모집 설정 바로가기</Link>
        </p>

        <div className="admin-top-actions">
          <button className="button button-dark" type="submit" form={FORM_ID}>
            변경사항 저장
          </button>
        </div>
        <SettingsSaveBar formId={FORM_ID} />
      </div>
    </>
  );
}
