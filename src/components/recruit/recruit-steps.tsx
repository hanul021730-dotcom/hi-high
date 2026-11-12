"use client";
// SCR-P07 ③ 지원 단계 (FN-P15 · P15a, 2026-11-11): 한 번에 한 가지 행동만.
// 처음에는 아무 단계도 보이지 않는다 → 첫 화면 '지원하기'로 STEP 1(양식 내려받기)이 일정 아래에 열린다
// → '양식 내려받기'를 누르면 다운로드를 시작하고 같은 자리에서 STEP 2(제출)로 바뀐다. 다운로드 창을 열지 못하면 STEP 1에 남아 다시 시도.
// '작성한 지원서 바로 제출'은 STEP 2로 바로. STEP 2의 '양식 다시 받기'는 단계를 바꾸지 않아 입력 · 파일이 그대로 남는다.
// 단계가 열리면 제목이 고정 상단바 아래 보이게 스크롤(모션 줄이기면 즉시)하고 키보드 초점을 그 제목으로 옮긴다.
import { useCallback, useEffect, useState } from "react";
import type { CompleteApplicationResult, PrepareApplicationResult } from "@/app/(public)/recruit/actions";
import { ApplicationForm } from "./application-form";
import styles from "./recruit-steps.module.css";

type Step = 0 | 1 | 2;
const OPEN_EVENT = "hihigh:recruit-open";
const STEP_IDS: Record<1 | 2, string> = { 1: "recruit-download", 2: "recruit-submit" };

function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** 첫 화면 '지원하기'. 단계 영역에 열라고 알린다(이미 열려 있으면 그 단계로 이동만). */
export function ApplyStartButton({ className }: { className?: string }) {
  return (
    <a
      href="#recruit-apply"
      className={className}
      aria-label="신입 부원 지원하기: 지원서 양식 내려받기 열기"
      onClick={(event) => {
        event.preventDefault();
        window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: 1 }));
      }}
    >
      지원하기
    </a>
  );
}

type Props = {
  fileUrl: string;
  fileRule: string;
  fallbackFormUrl: string;
  contactEmail: string;
  prepare: (input: unknown) => Promise<PrepareApplicationResult>;
  complete: (input: unknown) => Promise<CompleteApplicationResult>;
};

export function RecruitSteps({ fileUrl, fileRule, fallbackFormUrl, contactEmail, prepare, complete }: Props) {
  const [step, setStep] = useState<Step>(0);
  const [downloadError, setDownloadError] = useState(false);
  const [redownload, setRedownload] = useState<string | null>(null);
  // 이동 요청 횟수: 단계가 그대로여도(STEP 2에서 '지원하기'를 다시 누름) 제목으로 다시 이동하게
  const [moves, setMoves] = useState(0);

  const go = useCallback((next: 1 | 2) => {
    setMoves((n) => n + 1);
    // 뒤로 가지 않는다: STEP 2에서 '지원하기'를 다시 눌러도 입력한 내용이 남도록 그 자리로 이동만
    setStep((current) => (current > next ? current : next));
    history.replaceState(null, "", `#${STEP_IDS[next]}`);
  }, []);

  // 첫 화면 버튼 · 주소의 #recruit-download / #recruit-submit 으로 열기
  useEffect(() => {
    const onOpen = (e: Event) => go(((e as CustomEvent).detail as 1 | 2) ?? 1);
    window.addEventListener(OPEN_EVENT, onOpen);
    // 주소로 바로 들어온 경우: 첫 그림이 끝난 뒤에 연다
    const hash = window.location.hash.slice(1);
    const initial = hash === STEP_IDS[2] ? 2 : hash === STEP_IDS[1] || hash === "recruit-apply" ? 1 : 0;
    const frame = initial ? requestAnimationFrame(() => go(initial)) : 0;
    return () => {
      window.removeEventListener(OPEN_EVENT, onOpen);
      cancelAnimationFrame(frame);
    };
  }, [go]);

  // 단계가 바뀐 뒤: 제목으로 스크롤 + 초점
  useEffect(() => {
    if (step === 0 || moves === 0) return;
    const heading = document.getElementById(STEP_IDS[step]);
    if (!heading) return;
    // 패널은 막 올라오는 중(아래로 14px 밀려 있음)이라, 다 올라온 뒤의 위치로 계산한다
    const shift = parseFloat(getComputedStyle(heading.closest("[data-step]") ?? heading).translate.split(" ")[1] ?? "0") || 0;
    const top = heading.getBoundingClientRect().top - shift;
    const offset = parseFloat(getComputedStyle(heading).scrollMarginTop) || 0;
    // 이미 제목이 상단바 바로 아래에 있으면 움직이지 않는다(STEP 1 → 2가 같은 자리에서 바뀔 때)
    if (Math.abs(top - offset) > 24) window.scrollTo({ top: window.scrollY + top - offset, behavior: reducedMotion() ? "instant" : "smooth" });
    heading.focus({ preventScroll: true });
  }, [step, moves]);

  /** 새 창으로 양식을 연다(드라이브 링크는 바로 내려받는 주소로 바뀌어 있다). 창을 열지 못하면 false. */
  function startDownload(): boolean {
    if (!fileUrl) return false;
    const win = window.open(fileUrl, "_blank");
    if (!win) return false;
    win.opener = null;
    return true;
  }

  function onDownload() {
    if (startDownload()) {
      setDownloadError(false);
      go(2);
    } else {
      setDownloadError(true);
    }
  }

  function onRedownload(event: React.MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    setRedownload(startDownload() ? "양식 다운로드를 다시 시작했어요." : "양식을 열지 못했어요. 팝업 차단을 풀거나 잠시 후 다시 눌러 주세요.");
  }

  if (step === 0) return <div id="recruit-apply" className={styles.anchor} />;

  return (
    <section id="recruit-apply" className={styles.flow} aria-label="지원서 접수">
      {step === 1 && (
        <div key="step1" data-step="1" className={styles.panel}>
          <div className={styles.head}>
            <p className={styles.no}>
              STEP 1 <span>/ 2</span>
            </p>
            <h2 id="recruit-download" tabIndex={-1} className={styles.title}>
              지원서 양식 내려받기
            </h2>
          </div>
          <div className={styles.body}>
            {fileUrl ? (
              <>
                <p className={styles.text}>양식을 내려받아 작성한 뒤 {fileRule}로 저장해 주세요.</p>
                <div className={styles.actions}>
                  <button type="button" className={styles.primary} onClick={onDownload}>
                    {downloadError ? "다시 시도하기" : "양식 내려받기"}
                  </button>
                  <button type="button" className={styles.textLink} onClick={() => go(2)}>
                    작성한 지원서 바로 제출
                  </button>
                </div>
                {downloadError && (
                  <p className={styles.error} role="alert">
                    다운로드를 시작하지 못했어요. 팝업 차단을 풀고 다시 눌러 주세요. 계속 안 되면{" "}
                    <a href={fileUrl} target="_blank" rel="noopener noreferrer">
                      양식을 새 창에서 열기
                    </a>
                    를 눌러 주세요.
                  </p>
                )}
              </>
            ) : (
              <>
                <p className={styles.text}>
                  지금은 양식 파일을 준비 중이에요.{" "}
                  {contactEmail ? (
                    <>
                      <a href={`mailto:${contactEmail}`}>{contactEmail}</a>로 요청해 주세요.
                    </>
                  ) : (
                    "문의 이메일로 요청해 주세요."
                  )}
                </p>
                <div className={styles.actions}>
                  <button type="button" className={styles.textLink} onClick={() => go(2)}>
                    작성한 지원서 바로 제출
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {step === 2 && (
        <div key="step2" data-step="2" className={styles.panel}>
          <div className={styles.head}>
            <p className={styles.no}>
              STEP 2 <span>/ 2</span>
            </p>
            <h2 id="recruit-submit" tabIndex={-1} className={styles.title}>
              작성한 지원서 제출하기
            </h2>
            {fileUrl && (
              <p className={styles.again}>
                <a href={fileUrl} onClick={onRedownload}>
                  양식 다시 받기
                </a>
                {redownload && (
                  <span role="status" aria-live="polite">
                    {redownload}
                  </span>
                )}
              </p>
            )}
          </div>
          <div className={styles.body}>
            {fallbackFormUrl ? (
              <>
                <p className={styles.text}>지금은 구글폼으로 제출을 받고 있어요. 파일을 올리려면 구글 로그인이 필요해요.</p>
                <div className={styles.actions}>
                  <a className={styles.primary} href={fallbackFormUrl} target="_blank" rel="noopener noreferrer">
                    구글폼으로 제출하기
                  </a>
                </div>
              </>
            ) : (
              <>
                <p className={styles.text}>로그인 없이 바로 제출돼요. 제출하면 운영진에게 알림이 가요.</p>
                <ApplicationForm prepare={prepare} complete={complete} contactEmail={contactEmail} />
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
