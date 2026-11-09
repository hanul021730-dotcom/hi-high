// SCR-P09 임원진 (FN-P08): Staff 탭을 기수별 조직도로. 회장단(회장 · 부서 없는 임원) → 부서별 임원.
import type { Metadata } from "next";
import { getStaff } from "@/lib/repo/staff";
import { LeadershipDirectory, type Generation } from "./leadership-directory";

export const metadata: Metadata = { title: "역대 임원진", description: "하이하이를 이어 온 역대 임원진을 소개합니다." };

/** 0 = 회장, 1 = 부서가 없는 임원(부회장 · 총무 등) → 회장단, 2 = 부서 임원 → 부서 상자 */
function tierOf(role: string, dept: string): 0 | 1 | 2 {
  if (role.replace(/\s/g, "") === "회장") return 0;
  return !dept || dept === "공통" ? 1 : 2;
}

export default async function ExecutivesPage() {
  const staff = await getStaff();
  const terms = [staff.currentTerm, ...Object.keys(staff.past).map(Number)].filter((t, i, arr) => t > 0 && arr.indexOf(t) === i).sort((a, b) => b - a);
  const generations: Generation[] = terms
    .map((term) => ({
      label: `${term}기`,
      members: (term === staff.currentTerm ? staff.current : (staff.past[term] ?? [])).map((s) => ({
        id: s.id,
        name: s.name,
        role: s.role,
        dept: s.dept && s.dept !== "공통" ? s.dept : "",
        message: s.intro,
        photoFileId: s.photoFileId,
        tier: tierOf(s.role, s.dept),
      })),
    }))
    .filter((g) => g.members.length > 0);
  return <LeadershipDirectory generations={generations} />;
}
