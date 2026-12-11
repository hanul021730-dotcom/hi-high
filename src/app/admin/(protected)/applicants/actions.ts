"use server";
// FN-A11 지원자 관리: 상태 · 메모 · 6개월 뒤 수동 삭제 · 한 명 삭제(BL-55) (DSGN-03 §2.9). 첫 줄 requireAdmin → zod → repo.
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/require-admin";
import { invalidate, TAGS } from "@/lib/cache";
import { todayKST } from "@/lib/format";
import { copyApplicantToDrive, copyMissingToDrive, deleteApplicant, purgeApplicants, saveApplicantNote, setApplicantStatus } from "@/lib/repo/applicants";
import { getSiteConfig, setConfigValue } from "@/lib/repo/config";
import { addMonths, APPLICANT_ID_RE, DeleteApplicantInputSchema, parseSchedule, PurgeApplicantsInputSchema, RETENTION_MONTHS, SaveApplicantNoteInputSchema, scheduleEndDate, SetApplicantStatusInputSchema } from "@/lib/schemas/applicant";
import type { ActionResult } from "@/lib/types";

export async function setApplicantStatusAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = SetApplicantStatusInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: "입력 값을 확인해 주세요." };
  return setApplicantStatus(parsed.data.id, parsed.data.status);
}

export async function saveApplicantNoteAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = SaveApplicantNoteInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: parsed.error.issues[0]?.message ?? "입력 값을 확인해 주세요." };
  return saveApplicantNote(parsed.data.id, parsed.data.note);
}

/** 지원자 한 명 삭제(BL-55). 화면에서 확인 팝업을 거친 뒤에만 불린다. */
export async function deleteApplicantAction(input: unknown): Promise<ActionResult<{ name: string; driveUrl: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = DeleteApplicantInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: "입력 값을 확인해 주세요." };
  return deleteApplicant(parsed.data.id);
}

/** 모집 종료 + 6개월이 지나야 가능(운영진이 직접 누를 때만, 자동 삭제 없음). 현재 모집 중인 기수는 거절. 끝나면 Config recruit_purged_{기수}=TRUE. */
export async function purgeApplicantsAction(input: unknown): Promise<ActionResult<{ purged: number; failed: number; drive: number | "failed" | null }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = PurgeApplicantsInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: "입력 값을 확인해 주세요." };
  const { term } = parsed.data;
  const config = await getSiteConfig();
  const today = todayKST();
  if (term === config.recruit_term) {
    if (config.recruit_on) return { ok: false, code: "VALIDATION", message: "지금 모집 중인 기수예요. 모집을 닫고 6개월 뒤에 삭제할 수 있어요." };
    const end = scheduleEndDate(parseSchedule(config.recruit_schedule, today));
    if (end && addMonths(end, RETENTION_MONTHS) > today) return { ok: false, code: "VALIDATION", message: `모집 종료 + ${RETENTION_MONTHS}개월(${addMonths(end, RETENTION_MONTHS)}) 뒤에 삭제할 수 있어요.` };
  }
  const result = await purgeApplicants(term);
  if (!result.ok) return result;
  if (result.data.failed === 0) {
    await setConfigValue(`recruit_purged_${term}`, "TRUE");
    invalidate(TAGS.config);
  }
  return result;
}

/** 드라이브 지원서 폴더로 다시 복사(자동 복사가 실패했거나 폴더를 나중에 설정했을 때). */
export async function copyApplicantToDriveAction(input: unknown): Promise<ActionResult<{ url: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const id = typeof input === "object" && input !== null ? String((input as Record<string, unknown>).id ?? "") : "";
  if (!APPLICANT_ID_RE.test(id)) return { ok: false, code: "VALIDATION", message: "입력 값을 확인해 주세요." };
  const result = await copyApplicantToDrive(id);
  if (result.status === "copied") return { ok: true, data: { url: result.url } };
  if (result.status === "failed") return { ok: false, code: "UPSTREAM", message: result.message };
  const reason = result.reason === "no-folder" ? "사이트 설정에 드라이브 지원서 폴더를 먼저 넣어 주세요." : result.reason === "no-file" ? "이 접수에는 파일이 없어요." : "드라이브 저장 창구(Apps Script)가 아직 연결되지 않았어요.";
  return { ok: false, code: "VALIDATION", message: reason };
}

/** 접수 점검(FN-A11a)에서 빠진 드라이브 사본을 한 건씩 차례로 다시 복사. 시간이 모자라면 남은 건수를 돌려준다. */
export async function copyMissingToDriveAction(input: unknown): Promise<ActionResult<{ copied: number; failed: number; left: number }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = PurgeApplicantsInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: "입력 값을 확인해 주세요." };
  return copyMissingToDrive(parsed.data.term);
}

function backTo(formData: FormData, q: URLSearchParams): never {
  if (formData.get("audit") === "1") q.set("audit", "1");
  q.set("term", String(formData.get("term") ?? ""));
  q.set("status", String(formData.get("status_filter") ?? "all"));
  redirect(`/admin/applicants?${q.toString()}`);
}

/** <form> 어댑터 — 결과를 쿼리로 돌려준다(클라이언트 JS 없이 동작). */
/** 상태 + 메모 한 번에 저장(BL-81: [상태 저장] · [메모 저장] 두 버튼을 [저장] 하나로). 바뀐 값만 시트에 쓴다. */
export async function saveApplicantFormAction(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  const note = String(formData.get("note") ?? "");
  const q = new URLSearchParams();
  const statusChanged = status !== String(formData.get("prev_status") ?? "");
  const noteChanged = note.trim() !== String(formData.get("prev_note") ?? "").trim();
  if (!statusChanged && !noteChanged) {
    q.set("msg", "바뀐 내용이 없어요.");
    backTo(formData, q);
  }
  // 각 액션이 첫 줄에서 requireAdmin → zod 검증을 한다
  const result = statusChanged ? await setApplicantStatusAction({ id, status }) : null;
  const noteResult = result && !result.ok ? result : noteChanged ? await saveApplicantNoteAction({ id, note }) : null;
  const failed = [result, noteResult].find((r) => r && !r.ok);
  if (failed && !failed.ok) q.set("error", failed.message);
  else q.set("msg", "저장했어요.");
  backTo(formData, q);
}

export async function saveApplicantNoteFormAction(formData: FormData): Promise<void> {
  const result = await saveApplicantNoteAction({ id: String(formData.get("id") ?? ""), note: String(formData.get("note") ?? "") });
  const q = new URLSearchParams();
  if (result.ok) q.set("msg", String(formData.get("note") ?? "").trim() ? "메모를 저장했어요." : "메모를 지웠어요.");
  else q.set("error", result.message);
  backTo(formData, q);
}

export async function copyApplicantToDriveFormAction(formData: FormData): Promise<void> {
  const result = await copyApplicantToDriveAction({ id: String(formData.get("id") ?? "") });
  const q = new URLSearchParams();
  if (result.ok) q.set("msg", "드라이브 지원서 폴더로 복사했어요.");
  else q.set("error", result.message);
  backTo(formData, q);
}

export async function purgeApplicantsFormAction(formData: FormData): Promise<void> {
  const result = await purgeApplicantsAction({ term: String(formData.get("term") ?? "") });
  const q = new URLSearchParams();
  if (result.ok && result.data) {
    const d = result.data;
    const drive = d.drive === null ? "" : d.drive === "failed" ? " 드라이브의 기수 폴더는 지우지 못했어요 — 드라이브에서 직접 지워 주세요." : ` 드라이브 폴더의 ${d.drive}개 파일도 휴지통으로 보냈어요(휴지통 비우기까지 해 주세요).`;
    q.set("msg", `${d.purged}건의 파일 · 이름 · 연락처 · 링크를 지웠어요.${d.failed ? ` 파일 삭제 실패 ${d.failed}건은 다시 실행해 주세요.` : ""}${drive}`);
  } else if (result.ok) q.set("msg", "삭제했어요.");
  else q.set("error", result.message);
  backTo(formData, q);
}

export async function deleteApplicantFormAction(formData: FormData): Promise<void> {
  const result = await deleteApplicantAction({ id: String(formData.get("id") ?? "") });
  const q = new URLSearchParams();
  if (result.ok && result.data) {
    const drive = result.data.driveUrl ? " 드라이브에 복사해 둔 사본은 남아 있으니 드라이브에서 직접 지워 주세요." : "";
    q.set("msg", `${result.data.name || "지원자"}의 지원서와 기록을 삭제했어요.${drive}`);
  } else if (result.ok) q.set("msg", "삭제했어요.");
  else q.set("error", result.message);
  backTo(formData, q);
}

export async function copyMissingToDriveFormAction(formData: FormData): Promise<void> {
  const result = await copyMissingToDriveAction({ term: String(formData.get("term") ?? "") });
  const q = new URLSearchParams();
  if (result.ok && result.data) {
    const d = result.data;
    const parts = [`드라이브로 ${d.copied}건을 복사했어요.`];
    if (d.failed) parts.push(`${d.failed}건은 실패했어요.`);
    if (d.left) parts.push(`${d.left}건이 남았어요. 잠시 뒤 [빠진 사본 모두 복사]를 한 번 더 눌러 주세요.`);
    q.set(d.failed && !d.copied ? "error" : "msg", parts.join(" "));
  } else if (result.ok) q.set("msg", "복사했어요.");
  else q.set("error", result.message);
  backTo(formData, q);
}
