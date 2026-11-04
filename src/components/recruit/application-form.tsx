"use client";
// SCR-P07 ④ 지원서 제출 폼 (FN-P15a). 파일 형식 · 크기는 고르는 즉시 검사, 제출 중엔 "올리는 중…", 성공하면 완료 화면.
import Link from "next/link";
import { useActionState, useState } from "react";
import type { ApplicationResult } from "@/app/(public)/recruit/actions";
import { validateApplicationFile } from "@/lib/schemas/applicant";

type Props = { action: (prev: ApplicationResult | null, formData: FormData) => Promise<ApplicationResult>; contactEmail: string };

export function ApplicationForm({ action, contactEmail }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const [fileError, setFileError] = useState<string | null>(null);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  const topError = state && !state.ok && !state.fieldErrors ? state.message : null;

  if (state?.ok && state.data) {
    return (
      <div className="recruit-done" role="status">
        <p className="recruit-done-icon" aria-hidden>
          ✔
        </p>
        <h2>지원서를 받았어요</h2>
        <p className="recruit-done-receipt">
          접수번호 <b>{state.data.receipt}</b>
        </p>
        {state.data.nextStep && <p className="recruit-done-next">다음 단계: {state.data.nextStep}</p>}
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
    <form action={formAction} className="recruit-form" aria-label="지원서 제출" encType="multipart/form-data">
      <label className="recruit-alert-hp" aria-hidden="true">
        웹사이트
        <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
      {topError && (
        <p className="recruit-alert-status error" role="alert">
          {topError}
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
        지원서 파일 (pdf · docx · hwp · hwpx, 10MB 이하)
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
        <button className="button button-dark" type="submit" disabled={pending || Boolean(fileError)}>
          {pending ? "올리는 중…" : "제출하기"}
        </button>
        {pending && <span className="muted">파일을 올리고 있어요. 창을 닫지 말아 주세요.</span>}
      </div>
    </form>
  );
}
