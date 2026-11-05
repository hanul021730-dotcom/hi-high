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
      ? "모집 소식만 보내요. 광고는 없어요."
      : state.ok
        ? state.data?.added === false
          ? "이미 알림을 신청한 메일이에요."
          : "신청했어요! 모집이 열리면 메일로 알려 드릴게요."
        : state.code === "VALIDATION"
          ? state.message.includes("동의")
            ? "개인정보 수집 · 이용에 먼저 동의해 주세요."
            : "이메일 주소를 확인해 주세요."
          : state.code === "CONFLICT"
            ? "요청이 많아요. 잠시 후 다시 시도해 주세요."
            : "지금은 저장하지 못했어요. 잠시 후 다시 시도해 주세요.";
  return (
    <form action={action} className={styles.joinForm} noValidate>
      <label className={styles.joinField}>
        <span className={styles.srOnly}>이메일 주소</span>
        <input name="email" type="email" required autoComplete="email" inputMode="email" placeholder="your@email.com" disabled={done} value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <input className={styles.honey} name="website" tabIndex={-1} autoComplete="off" aria-hidden />
      <div className={styles.joinRow}>
        <label className={styles.joinAgree}>
          <input type="checkbox" name="agree" required disabled={done} checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>
            모집 알림을 위한 이메일 수집 · 이용에 동의해요. (<Link href="/privacy">개인정보 안내</Link>)
          </span>
        </label>
        <button type="submit" className={styles.joinSubmit} disabled={pending || done}>
          {done ? "신청 완료" : pending ? "보내는 중" : "알림 받기"}
        </button>
      </div>
      <p className={styles.joinStatus} role="status" aria-live="polite">
        {status}
      </p>
    </form>
  );
}
