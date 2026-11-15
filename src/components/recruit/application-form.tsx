"use client";
// SCR-P07 ③ 지원서 제출 폼 (FN-P15a). 이름 · 연락처(데스크톱 나란히, 휴대폰 한 줄씩) → 지원서 파일 → 개인정보 동의 → 제출.
// 파일을 고르면 파일명 · 크기와 '파일 바꾸기'가 보이고, 형식 · 크기는 고르는 즉시 검사한다.
// 제출은 3단계: ① 서버가 입력을 확인하고 업로드 주소를 준다 → ② 브라우저가 파일을 저장소로 직접 올린다(진행률) → ③ 서버가 접수를 기록한다.
// 제출 중 · 완료 · 오류는 모두 이 폼 안에서 보여 준다.
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import type { CompleteApplicationResult, PrepareApplicationResult } from "@/app/(public)/recruit/actions";
import { PutFileError, putFile } from "@/lib/put-file";
import { ALLOWED_EXTENSIONS, MAX_FILE_MB, validateApplicationFile } from "@/lib/schemas/applicant";
import styles from "./application-form.module.css";

type Props = {
  prepare: (input: unknown) => Promise<PrepareApplicationResult>;
  complete: (input: unknown) => Promise<CompleteApplicationResult>;
  contactEmail: string;
};

type Phase = "idle" | "checking" | "uploading" | "saving";
type Failure = { message: string; fieldErrors?: Record<string, string> };
type Done = { receipt: string; nextStep: string | null };

const PHASE_LABEL: Record<Phase, string> = { idle: "지원서 제출하기", checking: "확인하는 중", uploading: "파일 올리는 중", saving: "접수하는 중" };
const ACCEPT = ALLOWED_EXTENSIONS.map((e) => `.${e}`).join(",") + ",application/pdf";

function uploadFailure(error: unknown): string {
  if (error instanceof PutFileError) {
    if (error.reason === "timeout") return "파일을 올리는 데 시간이 너무 오래 걸렸어요. 연결 상태를 확인하고 다시 시도해 주세요.";
    if (error.reason === "rejected") return "파일을 올리지 못했어요. 페이지를 새로고침한 뒤 다시 시도해 주세요.";
  }
  return "파일을 올리지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.";
}

function formatSize(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(bytes / 1024))}KB`;
}

export function ApplicationForm({ prepare, complete, contactEmail }: Props) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const busy = phase !== "idle";
  const errors = failure?.fieldErrors ?? {};
  const topError = failure && !failure.fieldErrors ? failure.message : null;
  const shownFileError = fileError ?? errors.file ?? null;

  function onPick(picked: File | undefined) {
    if (!picked) return;
    const r = validateApplicationFile({ name: picked.name, type: picked.type, size: picked.size });
    setFile(picked);
    setFileError(r.ok ? null : r.message);
    if (failure?.fieldErrors?.file) setFailure(null);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!file) {
      setFileError("지원서 파일을 골라 주세요");
      fileInput.current?.focus();
      return;
    }
    if (fileError) return;
    const form = new FormData(event.currentTarget);
    setFailure(null);
    setProgress(0);
    setPhase("checking");
    try {
      const prepared = await prepare({
        name: form.get("name"),
        contact: form.get("contact"),
        agree: form.get("agree"),
        website: form.get("website"),
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
      });
      if (!prepared.ok) {
        setFailure({ message: prepared.message, fieldErrors: prepared.fieldErrors });
        return;
      }
      if (!prepared.data || prepared.data.skip) {
        setDone({ receipt: "0000", nextStep: null });
        return;
      }

      setPhase("uploading");
      try {
        await putFile({ url: prepared.data.uploadUrl, headers: prepared.data.uploadHeaders, file, onProgress: setProgress });
      } catch (error) {
        setFailure({ message: uploadFailure(error) });
        return;
      }

      setPhase("saving");
      const result = await complete({ ticket: prepared.data.ticket });
      if (!result.ok) {
        setFailure({ message: result.message });
        return;
      }
      if (result.data) setDone({ receipt: result.data.receipt, nextStep: result.data.nextStep });
    } catch {
      setFailure({ message: "제출하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요." });
    } finally {
      setPhase("idle");
    }
  }

  if (done) {
    return (
      <div className={styles.done} role="status" tabIndex={-1} ref={(el) => el?.focus()}>
        <span className={styles.doneMark} aria-hidden />
        <h3>지원서를 받았어요</h3>
        <p className={styles.receipt}>
          접수번호 <b>{done.receipt}</b>
        </p>
        {done.nextStep && <p className={styles.next}>다음 단계 {done.nextStep}</p>}
        <p className={styles.doneNote}>
          결과는 남겨 주신 연락처로 알려드려요.
          {contactEmail && (
            <>
              {" "}
              궁금한 점은 <a href={`mailto:${contactEmail}`}>{contactEmail}</a>로 물어봐 주세요.
            </>
          )}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className={styles.form} aria-label="지원서 제출" aria-busy={busy}>
      <label className="recruit-alert-hp" aria-hidden="true">
        웹사이트
        <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>

      <div className={styles.pair}>
        <label className={styles.field}>
          <span>이름</span>
          <input name="name" required minLength={2} maxLength={20} autoComplete="name" placeholder="홍길동" disabled={busy} aria-invalid={errors.name ? true : undefined} />
          {errors.name && <em className={styles.error}>{errors.name}</em>}
        </label>
        <label className={styles.field}>
          <span>연락처</span>
          <input name="contact" required inputMode="tel" autoComplete="tel" placeholder="010-0000-0000" maxLength={20} disabled={busy} aria-invalid={errors.contact ? true : undefined} />
          {errors.contact && <em className={styles.error}>{errors.contact}</em>}
        </label>
      </div>

      <div className={styles.field}>
        <span id="apply-file-label">지원서 파일</span>
        <input
          ref={fileInput}
          id="apply-file"
          className={styles.fileInput}
          name="file"
          type="file"
          accept={ACCEPT}
          disabled={busy}
          aria-labelledby="apply-file-label"
          aria-describedby="apply-file-rule"
          aria-invalid={shownFileError ? true : undefined}
          onChange={(e) => onPick(e.currentTarget.files?.[0])}
        />
        {file ? (
          <div className={styles.fileChosen} data-invalid={shownFileError ? "" : undefined}>
            <span className={styles.fileName}>
              <b>{file.name}</b>
              <small>{formatSize(file.size)}</small>
            </span>
            <label htmlFor="apply-file" className={styles.fileSwap} data-disabled={busy || undefined}>
              파일 바꾸기
            </label>
          </div>
        ) : (
          <label htmlFor="apply-file" className={styles.filePick} data-invalid={shownFileError ? "" : undefined}>
            <b>파일 고르기</b>
            <span>작성한 지원서를 선택해 주세요</span>
          </label>
        )}
        <small id="apply-file-rule" className={styles.hint}>
          {ALLOWED_EXTENSIONS.join(" · ")} 파일, {MAX_FILE_MB}MB 이하
        </small>
        {shownFileError && (
          <em className={styles.error} role="alert">
            {shownFileError}
          </em>
        )}
      </div>

      <label className={styles.agree}>
        <input type="checkbox" name="agree" required disabled={busy} />
        <span>
          개인정보 수집 · 이용에 동의해요. 이름 · 연락처 · 지원서 파일은 HI-HIGH 운영진이 선발 목적으로만 보관하고, 모집 종료 후 30일 안에 삭제해요(합격자는 입부 처리 후). 제3자에게 주지 않아요.{" "}
          <Link href="/privacy">개인정보 · 사진 안내</Link>
          {errors.agree && <em className={styles.error}> {errors.agree}</em>}
        </span>
      </label>

      {topError && (
        <div className={styles.failure} role="alert">
          <b>제출하지 못했어요</b>
          <p>
            {topError}
            {contactEmail && (
              <>
                {" "}
                계속 안 되면 <a href={`mailto:${contactEmail}`}>{contactEmail}</a>로 보내 주세요.
              </>
            )}
          </p>
        </div>
      )}

      <div className={styles.actions}>
        <button className={styles.submit} type="submit" disabled={busy}>
          {PHASE_LABEL[phase]}
        </button>
        {busy && (
          <div className={styles.progress} role="status" aria-live="polite">
            <span className={styles.bar} aria-hidden>
              <i style={{ width: `${phase === "checking" ? 8 : phase === "saving" ? 100 : Math.max(8, progress)}%` }} />
            </span>
            <span>{phase === "uploading" ? `파일을 올리고 있어요 ${progress}%. 창을 닫지 말아 주세요.` : phase === "saving" ? "접수를 기록하고 있어요." : "입력한 내용을 확인하고 있어요."}</span>
          </div>
        )}
      </div>
    </form>
  );
}
