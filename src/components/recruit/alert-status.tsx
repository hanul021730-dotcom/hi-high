"use client";
// SCR-P07 ⑤ 알림 신청 결과 문구 (FN-P15). 페이지는 정적으로 두고 ?alert= 만 브라우저에서 읽는다.
import { useSearchParams } from "next/navigation";

const MESSAGES: Record<string, { tone: "ok" | "error"; text: string }> = {
  ok: { tone: "ok", text: "신청했어요. 접수가 열리면 이메일로 알려드릴게요." },
  dup: { tone: "ok", text: "이미 신청된 이메일이에요. 접수가 열리면 알려드릴게요." },
};

export function RecruitAlertStatus() {
  const sp = useSearchParams();
  const alert = sp.get("alert");
  if (!alert) return null;
  const item = alert === "error" ? { tone: "error" as const, text: sp.get("msg") || "저장하지 못했어요. 잠시 후 다시 시도해 주세요." } : MESSAGES[alert];
  if (!item) return null;
  return (
    <p className={`recruit-alert-status ${item.tone}`} role={item.tone === "error" ? "alert" : "status"}>
      {item.text}
    </p>
  );
}
