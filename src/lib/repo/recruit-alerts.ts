import "server-only";
// RecruitAlerts 탭 쓰기 (FN-P15 사전 알림). 인증 없이 행이 추가되는 탭이므로 이 파일 밖에서는 쓰지 않는다.
import { isSheetsConfigured } from "@/lib/env";
import { nowKST } from "@/lib/format";
import { appendRow, readTabs } from "@/lib/google/sheets";
import { RECRUIT_ALERT_LIMIT, RECRUIT_ALERT_TAB, type RecruitAlertRow } from "@/lib/schemas/recruit";

/** 이메일 한 건 추가. 이미 있으면 추가하지 않고 added:false. 호출자가 검증 · 봇 방지를 마친 뒤여야 한다. */
export async function addRecruitAlert(input: { email: string; term: string }): Promise<{ added: boolean }> {
  if (!isSheetsConfigured()) throw new Error("시트가 연결되지 않아 저장할 수 없어요");
  const tabs = await readTabs([RECRUIT_ALERT_TAB]);
  const tab = tabs[RECRUIT_ALERT_TAB];
  if (!tab || !tab.header.includes("email")) throw new Error(`${RECRUIT_ALERT_TAB} 탭에 email 열이 없어요`);
  if (tab.rows.length >= RECRUIT_ALERT_LIMIT) throw new Error("알림 신청이 가득 찼어요");
  const exists = tab.rows.some((r) => (r.cells["email"] ?? "").trim().toLowerCase() === input.email);
  if (exists) return { added: false };
  const row: RecruitAlertRow = { created_at: nowKST(), email: input.email, term: input.term, status: "active", note: "" };
  await appendRow(RECRUIT_ALERT_TAB, tab.header, row);
  return { added: true };
}
