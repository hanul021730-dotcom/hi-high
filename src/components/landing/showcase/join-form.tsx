"use client";
// SCR-P01 마지막 화면 소식 받기 폼 (레퍼런스: grail-app.com 마지막 화면). FN-P15 모집 알림과 같은 RecruitAlerts 탭에 저장한다.
import Link from "next/link";
import { useActionState, useState } from "react";
import { subscribeRecruitAlertStateAction, type RecruitAlertState } from "@/app/(public)/recruit/actions";
import styles from "./showcase.module.css";

export function JoinForm() {
  const [state, action, pending] = useActionState<RecruitAlertState, FormData>(subscribeRecruitAlertStateAction, null);
  const done = state?.ok === true;
  // React 19 폼 액션은 제출 뒤 입력칸을 비우므로, 실패했을 때 다시 쓰지 않도록 값을 붙잡아 둔다
  const [email, setEmail] = useState("");
  const [agree, setAgree] = useState(false);
  return (
    <form action={action} className={styles.joinForm} noValidate>
      <label className={styles.joinField}>
        <span className={styles.srOnly}>이메일 주소</span>
        <input name="email" type="email" required autoComplete="email" inputMode="email" placeholder="이메일 주소" disabled={done} value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <input className={styles.honey} name="website" tabIndex={-1} autoComplete="off" aria-hidden />
      <div className={styles.joinRow}>
        <label className={styles.joinAgree}>
          <input type="checkbox" name="agree" required disabled={done} checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>
            모집 안내 메일 발송을 위해 이메일을 수집 · 이용하는 데 동의해요 (<Link href="/privacy">개인정보 안내</Link>)
          </span>
        </label>
        <button type="submit" className={styles.joinSubmit} disabled={pending || done}>
          {done ? "받는 중" : pending ? "보내는 중" : "소식 받기"}
        </button>
      </div>
      <p className={styles.joinStatus} role="status" aria-live="polite">
        {state === null
          ? "모집이 열리면 이메일로 알려 드려요 · 광고는 보내지 않아요"
          : state.ok
            ? state.data?.added === false
              ? "이미 소식을 받고 있어요."
              : "고마워요. 새 모집이 열리면 알려 드릴게요."
            : state.message}
      </p>
    </form>
  );
}
