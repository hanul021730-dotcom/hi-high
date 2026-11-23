// 시트 공통 enum · 셀 변환기 (DSGN-02 §1)
import { z } from "zod";

export const DEPTS = ["홍보부", "문화부", "봉사부", "공통"] as const;
export const Dept = z.enum(DEPTS);
export type Dept = z.infer<typeof Dept>;

/** 활동 필터 · 새 활동에서 고를 수 있는 부서. 홍보부는 예전 행을 읽기 위해서만 DEPTS에 남긴다. */
export const ACTIVITY_DEPTS = ["봉사부", "문화부"] as const satisfies readonly Dept[];
/** 새 활동의 부서 선택지: 부서 + 소속 없음(시트 값은 "공통"). MT · OT 같은 동아리 전체 활동용. */
export const ACTIVITY_DEPT_CHOICES = ["봉사부", "문화부", "공통"] as const satisfies readonly Dept[];

/** 화면 표시용 이름. 시트 값 "공통"은 "소속 없음"으로 보여 준다. */
export function deptLabel(dept: Dept): string {
  return dept === "공통" ? "소속 없음" : dept;
}

// BL-81(2026-11-24): 봉사 · 버킷 · 행사 세 가지로 줄였다. 시트에 남은 예전 값(카드뉴스 · 기획 · 기타)은 읽을 때 "행사"로 보인다(activity.ts).
export const ACTIVITY_TYPES = ["봉사", "버킷", "행사"] as const;
export const ActivityType = z.enum(ACTIVITY_TYPES);
export type ActivityType = z.infer<typeof ActivityType>;

/** 자료함 "자료" 탭에 모이는 분류. 그 밖의 category(폴더명, 자유 텍스트)는 "양식함" 탭의 폴더다. (FN-A08) */
export const RESOURCE_TAB_CATEGORIES = ["자료", "인수인계", "에이전트"] as const;
/** 위 분류 중 양식함 폴더로는 보이지 않는 것(에이전트 양식은 양식함 폴더 · 자료 탭 양쪽에 보인다). */
export const RESOURCE_ONLY_CATEGORIES = ["자료", "인수인계"] as const;
export const TEMPLATE_FOLDER_MAX = 30;
export const TEMPLATE_KINDS = ["doc", "sheet", "form", "slide", "folder", "link"] as const;

/** 체크박스 셀: "TRUE"/"FALSE"(빈칸은 FALSE) → boolean */
export const sheetBool = z
  .string()
  .default("")
  .transform((v) => v.trim().toUpperCase() === "TRUE");

/** 숫자 셀: "3,180,106" · "" 허용 */
export const sheetInt = z
  .string()
  .default("")
  .transform((v, ctx) => {
    const cleaned = v.replace(/[,\s원]/g, "");
    if (cleaned === "") return undefined;
    const n = Number(cleaned);
    if (!Number.isInteger(n)) {
      ctx.addIssue({ code: "custom", message: `정수가 아님: ${v}` });
      return z.NEVER;
    }
    return n;
  });

/** 필수 숫자 셀 */
export const sheetIntRequired = sheetInt.pipe(z.number().int());

/** 날짜 셀. YYYY-MM-DD가 기본이지만, 시트가 날짜로 자동 변환해 "2026. 10. 28" · "2026/10/28" · "2026-1-5"로 내려와도 YYYY-MM-DD로 맞춘다. */
export const sheetDate = z
  .string()
  .trim()
  .transform((v, ctx) => {
    const m = /^(\d{4})[.\-/]\s*(\d{1,2})[.\-/]\s*(\d{1,2})\.?$/.exec(v.replace(/^'/, "")); // 붙여넣기로 들어온 텍스트 접두 따옴표(')도 무시
    const mm = m ? Number(m[2]) : 0;
    const dd = m ? Number(m[3]) : 0;
    if (!m || mm < 1 || mm > 12 || dd < 1 || dd > 31) {
      ctx.addIssue({ code: "custom", message: "YYYY-MM-DD 형식이어야 해요" });
      return z.NEVER;
    }
    return `${m[1]}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
  });
export const sheetMonth = z.string().regex(/^\d{4}-\d{2}$/, "YYYY-MM 형식이어야 해요");
export const sheetText = z.string().default("").transform((v) => v.trim());
export const sheetUrl = z.string().trim().url();
