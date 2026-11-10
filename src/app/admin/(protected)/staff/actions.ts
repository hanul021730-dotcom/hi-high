"use server";
// FN-A16 임원진 관리(SCR-A12): 임원 추가 · 수정 · 공개/숨김 · 삭제. 저장은 Staff 시트 탭(공개 /executives에 바로 반영).
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/require-admin";
import { invalidate, TAGS } from "@/lib/cache";
import { deleteStaff, saveStaff, saveStaffBulk, setStaffActive } from "@/lib/repo/staff";
import { DeleteStaffInputSchema, SetStaffActiveInputSchema, STAFF_EXTRA_ROWS, STAFF_SLOTS, StaffBulkInputSchema, StaffSaveInputSchema } from "@/lib/schemas/others";
import type { ActionResult } from "@/lib/types";

const UPSTREAM = { ok: false as const, code: "UPSTREAM" as const, message: "시트에 저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
function failed(label: string) {
  return (error: unknown) => {
    console.warn(`[admin:staff] ${label} failed`, error instanceof Error ? error.message : error);
    return UPSTREAM;
  };
}

/** id가 있으면 수정, 없으면 추가. */
export async function saveStaffAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = StaffSaveInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: parsed.error.issues[0]?.message ?? "입력 값을 확인해 주세요." };
  const result = await saveStaff(parsed.data).catch(failed("save"));
  if (!result.ok) return result;
  invalidate(TAGS.staff);
  return { ok: true, data: result.data };
}

/** 한 기수 임원진을 한 번에 추가 · 수정(BL-57). */
export async function saveStaffBulkAction(input: unknown): Promise<ActionResult<{ added: number; updated: number }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = StaffBulkInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: parsed.error.issues[0]?.message ?? "입력 값을 확인해 주세요." };
  const result = await saveStaffBulk(parsed.data).catch(failed("bulk"));
  if (!result.ok) return result;
  invalidate(TAGS.staff);
  return { ok: true, data: result.data };
}

export async function setStaffActiveAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = SetStaffActiveInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: "입력 값을 확인해 주세요." };
  const result = await setStaffActive(parsed.data.id, parsed.data.active).catch(failed("active"));
  if (!result.ok) return result;
  invalidate(TAGS.staff);
  return { ok: true, data: result.data };
}

/** 시트에서 행을 지운다(되돌릴 수 없음). */
export async function deleteStaffAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return auth;
  const parsed = DeleteStaffInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION", message: "입력 값을 확인해 주세요." };
  const result = await deleteStaff(parsed.data.id).catch(failed("delete"));
  if (!result.ok) return result;
  invalidate(TAGS.staff);
  return { ok: true, data: result.data };
}

// ── <form action>용 어댑터: 결과를 쿼리로 돌려보낸다(클라이언트 JS 없이 동작) ──
function back(result: ActionResult<unknown>, okMessage: string, term?: string): never {
  const q = new URLSearchParams();
  if (result.ok) q.set("msg", okMessage);
  else q.set("error", result.message);
  if (term) q.set("term", term);
  redirect(`/admin/staff?${q.toString()}`);
}

export async function saveStaffFormAction(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  const term = String(formData.get("term") ?? "");
  const result = await saveStaffAction({
    ...(id ? { id } : {}),
    term,
    name: formData.get("name"),
    role: formData.get("role"),
    dept: formData.get("dept"),
    photo: formData.get("photo"),
    intro: formData.get("intro") ?? "",
    order: formData.get("order"),
    active: formData.get("active"),
  });
  back(result, id ? "고쳤어요. 임원진 화면에 바로 반영돼요." : "임원을 추가했어요.", term);
}

export async function setStaffActiveFormAction(formData: FormData): Promise<void> {
  const active = formData.get("active") === "true";
  back(await setStaffActiveAction({ id: String(formData.get("id") ?? ""), active }), active ? "다시 보이게 했어요." : "숨겼어요. 임원진 화면에서 사라지고 여기에는 남아 있어요.", String(formData.get("term") ?? ""));
}

export async function deleteStaffFormAction(formData: FormData): Promise<void> {
  back(await deleteStaffAction({ id: String(formData.get("id") ?? "") }), "임원을 지웠어요.", String(formData.get("term") ?? ""));
}

/** 한 번에 추가 폼: 줄마다 r{번호}_name · _role · _dept · _intro · _photo · _id. 9자리는 직책 · 부서가 정해져 있다. */
export async function saveStaffBulkFormAction(formData: FormData): Promise<void> {
  const term = String(formData.get("term") ?? "");
  const total = STAFF_SLOTS.length + STAFF_EXTRA_ROWS;
  const rows = Array.from({ length: total }, (_, i) => {
    const slot = STAFF_SLOTS[i];
    const id = String(formData.get(`r${i}_id`) ?? "");
    return {
      ...(id ? { id } : {}),
      role: slot ? slot.role : String(formData.get(`r${i}_role`) ?? ""),
      dept: slot ? slot.dept : String(formData.get(`r${i}_dept`) ?? "공통"),
      name: String(formData.get(`r${i}_name`) ?? ""),
      intro: String(formData.get(`r${i}_intro`) ?? ""),
      photo: String(formData.get(`r${i}_photo`) ?? ""),
      order: i + 1,
    };
  });
  const result = await saveStaffBulkAction({ term, rows });
  const msg = result.ok && result.data ? `${term}기 임원진을 저장했어요 — 추가 ${result.data.added}명 · 수정 ${result.data.updated}명. 임원진 화면에 바로 반영돼요.` : "저장했어요.";
  back(result, msg, term);
}

