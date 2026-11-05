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
  const status =
    state === null
      ? "Recruiting news only. No spam."
      : state.ok
        ? state.data?.added === false
          ? "You're already on the list."
          : "Thanks! We'll email you when recruiting opens."
        : state.code === "VALIDATION"
          ? state.message.includes("동의")
            ? "Please agree to the privacy notice first."
            : "Please check your email address."
          : state.code === "CONFLICT"
            ? "Too many requests. Please try again in a moment."
            : "We couldn't save it right now. Please try again later.";
  return (
    <form action={action} className={styles.joinForm} noValidate>
      <label className={styles.joinField}>
        <span className={styles.srOnly}>Email address</span>
        <input name="email" type="email" required autoComplete="email" inputMode="email" placeholder="your@email.com" disabled={done} value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <input className={styles.honey} name="website" tabIndex={-1} autoComplete="off" aria-hidden />
      <div className={styles.joinRow}>
        <label className={styles.joinAgree}>
          <input type="checkbox" name="agree" required disabled={done} checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>
            I agree to the collection and use of my email for recruitment notices. (<Link href="/privacy">Privacy</Link>)
          </span>
        </label>
        <button type="submit" className={styles.joinSubmit} disabled={pending || done}>
          {done ? "Subscribed" : pending ? "Sending" : "Notify me"}
        </button>
      </div>
      <p className={styles.joinStatus} role="status" aria-live="polite">
        {status}
      </p>
    </form>
  );
}
