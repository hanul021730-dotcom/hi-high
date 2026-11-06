"use client";
// SCR-P07 ④ 지원서 제출 폼 (FN-P15a). 파일 형식 · 크기는 고르는 즉시 검사.
// 제출은 3단계: ① 서버가 입력을 확인하고 업로드 주소를 준다 → ② 브라우저가 파일을 저장소로 직접 올린다(진행률 표시) → ③ 서버가 접수를 기록한다.
import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { CompleteApplicationResult, PrepareApplicationResult } from "@/app/(public)/recruit/actions";
import { PutFileError, putFile } from "@/lib/put-file";
import { MAX_FILE_MB, validateApplicationFile } from "@/lib/schemas/applicant";

type Props = {
  prepare: (input: unknown) => Promise<PrepareApplicationResult>;
  complete: (input: unknown) => Promise<CompleteApplicationResult>;
  contactEmail: string;
};

type Phase = "idle" | "checking" | "uploading" | "saving";
type Failure = { message: string; fieldErrors?: Record<string, string> };
type Done = { receipt: string; nextStep: string | null };

const PHASE_LABEL: Record<Phase, string> = { idle: "제출하기", checking: "확인하는 중…", uploading: "올리는 중…", saving: "접수하는 중…" };

function uploadFailure(error: unknown): string {
  if (error instanceof PutFileError) {
    if (error.reason === "timeout") return "파일을 올리는 데 시간이 너무 오래 걸렸어요. 연결 상태를 확인하고 다시 시도해 주세요.";
    if (error.reason === "rejected") return "파일을 올리지 못했어요. 페이지를 새로고침한 뒤 다시 시도해 주세요.";
  }
  return "파일을 올리지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.";
}

export function ApplicationForm({ prepare, complete, contactEmail }: Props) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const busy = phase !== "idle";
  const errors = failure?.fieldErrors ?? {};
  const topError = failure && !failure.fieldErrors ? failure.message : null;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) {
      setFileError("지원서 파일을 골라 주세요");
      return;
    }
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
      <div className="recruit-done" role="status">
        <p className="recruit-done-icon" aria-hidden>
          ✔
        </p>
        <h2>지원서를 받았어요</h2>
        <p className="recruit-done-receipt">
          접수번호 <b>{done.receipt}</b>
        </p>
        {done.nextStep && <p className="recruit-done-next">다음 단계: {done.nextStep}</p>}
        {contactEmail && (
          <p className="muted">
            문의: <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
          </p>
        )}
        <Link className="button button-dark" href="/">
          홈으로
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="recruit-form" aria-label="지원서 제출" aria-busy={busy}>
      <label className="recruit-alert-hp" aria-hidden="true">
        웹사이트
        <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
      {topError && (
        <p className="recruit-alert-status error" role="alert">
          {topError}
          {contactEmail && (
            <>
              {" "}
              계속 안 되면 <a href={`mailto:${contactEmail}`}>{contactEmail}</a>로 보내 주세요.
            </>
          )}
        </p>
      )}
      <div className="recruit-form-grid">
        <label>
          이름
          <input name="name" required minLength={2} maxLength={20} autoComplete="name" placeholder="홍길동" aria-invalid={errors.name ? true : undefined} />
          {errors.name && <span className="form-error">{errors.name}</span>}
        </label>
        <label>
          연락처
          <input name="contact" required inputMode="tel" autoComplete="tel" placeholder="010-0000-0000" maxLength={20} aria-invalid={errors.contact ? true : undefined} />
          {errors.contact && <span className="form-error">{errors.contact}</span>}
        </label>
      </div>
      <label>
        지원서 파일 (pdf · docx · hwp · hwpx, {MAX_FILE_MB}MB 이하)
        <input
          name="file"
          type="file"
          required
          accept=".pdf,.docx,.hwp,.hwpx,application/pdf"
          onChange={(e) => {
            const f = e.currentTarget.files?.[0];
            if (!f) return setFileError(null);
            const r = validateApplicationFile({ name: f.name, type: f.type, size: f.size });
            setFileError(r.ok ? null : r.message);
          }}
          aria-invalid={fileError || errors.file ? true : undefined}
        />
        {(fileError || errors.file) && <span className="form-error">{fileError ?? errors.file}</span>}
      </label>
      <label className="checkbox-label recruit-agree">
        <input type="checkbox" name="agree" required />
        <span>
          제출한 이름 · 연락처 · 지원서 파일은 HI-HIGH 운영진이 선발 목적으로만 보관하고, 모집 종료 후 30일 안에 삭제해요(합격자는 입부 처리 후). 제3자에게 주지 않아요. (<Link href="/privacy">개인정보 · 사진 안내</Link>)
          {errors.agree && <span className="form-error"> {errors.agree}</span>}
        </span>
      </label>
      <div className="recruit-actions">
        <button className="button button-dark" type="submit" disabled={busy || Boolean(fileError)}>
          {PHASE_LABEL[phase]}
        </button>
        {busy && (
          <span className="muted" role="status" aria-live="polite">
            {phase === "uploading" ? `파일을 올리고 있어요 (${progress}%). 창을 닫지 말아 주세요.` : "창을 닫지 말아 주세요."}
          </span>
        )}
      </div>
    </form>
  );
}
