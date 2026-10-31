// SCR-P07 모집 · 지원 (FN-P15): 안내문 · 지원 방법 3단계 · 지원서 양식 다운로드 · 구글폼(파일 업로드) 제출 · 모집 소식 이메일 알림.
// recruit_on이 아니면 "지금은 모집 기간이 아니에요" + 다음 접수 일정 + 알림 신청만.
import type { Metadata } from "next";
import { PageHeader } from "@/components/common";
import { toParagraphs } from "@/lib/format";
import { getSiteConfig } from "@/lib/repo/config";
import { getTemplates } from "@/lib/repo/templates";
import { subscribeRecruitAlertFormAction } from "./actions";

export const metadata: Metadata = { title: "모집 · 지원" };

const ALERT_MESSAGES: Record<string, { tone: "ok" | "error"; text: string }> = {
  ok: { tone: "ok", text: "신청했어요. 접수가 열리면 이메일로 알려드릴게요." },
  dup: { tone: "ok", text: "이미 신청된 이메일이에요. 접수가 열리면 알려드릴게요." },
};

/** 양식 링크: Config.recruit_file_url → 없으면 자료함(Templates) 리크루팅 항목 중 '지원서' 양식. */
async function resolveFormFileUrl(configUrl: string): Promise<string> {
  if (configUrl) return configUrl;
  try {
    const templates = await getTemplates();
    const item = templates.find((t) => t.category === "리크루팅" && t.kind !== "form" && t.kind !== "folder" && /지원서/.test(t.title));
    return item?.url ?? "";
  } catch {
    return "";
  }
}

export default async function Recruit({ searchParams }: { searchParams: Promise<{ alert?: string; msg?: string }> }) {
  const [config, sp] = await Promise.all([getSiteConfig(), searchParams]);
  const open = config.recruit_on;
  const paragraphs = toParagraphs(config.recruit_text);
  const fileUrl = open ? await resolveFormFileUrl(config.recruit_file_url) : "";
  const alert = sp.alert === "error" ? { tone: "error" as const, text: sp.msg || "저장하지 못했어요. 잠시 후 다시 시도해 주세요." } : sp.alert ? ALERT_MESSAGES[sp.alert] : undefined;
  const termLabel = config.recruit_term ? `${config.recruit_term}기 ` : "";
  const nextNotice = config.recruit_next_notice;

  return (
    <main>
      <PageHeader
        eyebrow="RECRUIT"
        title={open ? `${termLabel}신입 부원 모집` : "지금은 모집 기간이 아니에요"}
        description={open ? (config.recruit_period ? `접수 기간: ${config.recruit_period}` : undefined) : nextNotice || "다음 접수 일정은 인스타그램과 이메일로 먼저 알려드려요."}
      />
      <section className="container section compact recruit">
        <p className="tag-row">
          <span className={open ? "tag tag-green" : "tag tag-gray"}>{open ? "접수 중" : "마감"}</span>
          {open && config.recruit_period && <span className="tag tag-gray">{config.recruit_period}</span>}
        </p>

        {(open || paragraphs.length > 0) && (
          <article className="panel">
            {paragraphs.length ? paragraphs.map((p, i) => <p key={i}>{p}</p>) : <p>모집 안내를 준비 중이에요.</p>}
          </article>
        )}

        {open && (
          <section className="panel recruit-howto" aria-labelledby="recruit-howto-title">
            <p className="eyebrow">HOW TO APPLY</p>
            <h2 id="recruit-howto-title">지원 방법</h2>
            <ol className="recruit-steps">
              <li>
                <b>1</b>
                <div>
                  <strong>지원서 양식 내려받기</strong>
                  <p>{fileUrl ? "아래 버튼으로 양식 파일을 받아요." : "양식은 문의 이메일로 요청해 주세요."}</p>
                </div>
              </li>
              <li>
                <b>2</b>
                <div>
                  <strong>작성하기</strong>
                  <p>양식의 질문에 맞춰 작성하고 파일로 저장해요 (pdf · docx · hwp 중 하나, 10MB 이하).</p>
                </div>
              </li>
              <li>
                <b>3</b>
                <div>
                  <strong>제출하기</strong>
                  <p>{config.recruit_form_url ? "구글 폼에서 파일 1개를 올려요. 파일 업로드를 위해 구글 로그인이 필요해요." : "제출 방법은 문의 이메일로 안내드려요."}</p>
                </div>
              </li>
            </ol>
            <div className="recruit-actions">
              {fileUrl && (
                <a className="button button-dark" href={fileUrl} target="_blank" rel="noopener noreferrer">
                  지원서 양식 내려받기 ↓
                </a>
              )}
              {config.recruit_form_url && (
                <a className="button button-white recruit-submit" href={config.recruit_form_url} target="_blank" rel="noopener noreferrer">
                  작성한 지원서 제출하기 ↗
                </a>
              )}
            </div>
            <p className="muted">지원서는 모집이 끝나면 30일 안에 삭제하고, 합격자 파일은 입부 처리 후 삭제해요.</p>
          </section>
        )}

        {!open && (
          <section className="panel recruit-next" aria-labelledby="recruit-next-title">
            <p className="eyebrow">NEXT</p>
            <h2 id="recruit-next-title">다음 접수 일정</h2>
            <p className="recruit-next-notice">{nextNotice || "아직 정해지지 않았어요. 정해지면 아래 이메일 알림으로 먼저 알려드릴게요."}</p>
            {config.instagram_url && (
              <a className="text-link" href={config.instagram_url} target="_blank" rel="noopener noreferrer">
                인스타그램에서 소식 보기 ↗
              </a>
            )}
          </section>
        )}

        <section id="recruit-alert" className="panel recruit-alert" aria-labelledby="recruit-alert-title">
          <p className="eyebrow">GET NOTIFIED</p>
          <h2 id="recruit-alert-title">접수 일정 미리 받기</h2>
          <p className="muted">
            이메일을 남기면 {open ? "다음 지원서 접수가 열릴 때" : "지원서 접수가 열릴 때"} 일정과 지원 방법을 메일로 보내드려요.
            {nextNotice ? ` (${nextNotice})` : ""} 모집 안내에만 쓰고, 그 모집이 끝나면 지워요.
          </p>
          <form action={subscribeRecruitAlertFormAction}>
            <label className="recruit-alert-hp" aria-hidden="true">
              웹사이트
              <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
            </label>
            <label className="recruit-alert-email">
              <span>이메일</span>
              <input type="email" name="email" required maxLength={120} placeholder="you@example.com" autoComplete="email" inputMode="email" />
            </label>
            <button className="button button-dark" type="submit">
              알림 신청
            </button>
          </form>
          {alert && (
            <p className={`recruit-alert-status ${alert.tone}`} role={alert.tone === "error" ? "alert" : "status"}>
              {alert.text}
            </p>
          )}
        </section>

        {(config.contact_email || config.instagram_url) && (
          <p className="muted recruit-contact">
            문의: {config.contact_email && <a href={`mailto:${config.contact_email}`}>{config.contact_email}</a>}
            {config.contact_email && config.instagram_url && " · "}
            {config.instagram_url && (
              <a href={config.instagram_url} target="_blank" rel="noopener noreferrer">
                인스타그램 ↗
              </a>
            )}
          </p>
        )}
      </section>
    </main>
  );
}
