// SCR-P09 역대 임원진 (FN-P08): Staff 탭을 기수별로. 화면은 codex/green-brand의 LeadershipDirectory.
import type { Metadata } from "next";
import { getStaff } from "@/lib/repo/staff";
import { LeadershipDirectory, type Generation } from "./leadership-directory";
import "./executives.css";

export const metadata: Metadata = { title: "역대 임원진", description: "하이하이를 이어 온 역대 임원진을 소개합니다." };

const TONES = ["lime", "cream", "mint"] as const;

export default async function ExecutivesPage() {
  const staff = await getStaff();
  const terms = [staff.currentTerm, ...Object.keys(staff.past).map(Number)].filter((t, i, arr) => t > 0 && arr.indexOf(t) === i).sort((a, b) => b - a);
  const generations: Generation[] = terms
    .map((term) => ({
      label: `${term}기`,
      members: (term === staff.currentTerm ? staff.current : (staff.past[term] ?? [])).map((s, i) => ({
        id: s.id,
        name: s.name,
        role: s.role + (s.dept && s.dept !== "공통" ? ` · ${s.dept}` : ""),
        message: s.intro,
        photoFileId: s.photoFileId,
        tone: TONES[i % TONES.length] ?? "lime",
      })),
    }))
    .filter((g) => g.members.length > 0);
  return <LeadershipDirectory generations={generations} />;
}
