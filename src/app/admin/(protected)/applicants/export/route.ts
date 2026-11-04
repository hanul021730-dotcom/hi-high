// FN-A11 CSV 내보내기(면접 시간표 작성용). 운영진만, 로컬 다운로드만. proxy가 1차 관문이지만 여기서도 isAdmin()을 다시 본다.
import { isAdmin } from "@/lib/auth/require-admin";
import { listApplicantsForExport } from "@/lib/repo/applicants";
import { applicantsToCsv } from "@/lib/schemas/applicant";

export async function GET(request: Request): Promise<Response> {
  if (!(await isAdmin())) return new Response("Unauthorized", { status: 401 });
  const term = (new URL(request.url).searchParams.get("term") ?? "").trim().slice(0, 10);
  if (!term) return new Response("term이 필요해요", { status: 400 });
  const csv = applicantsToCsv(await listApplicantsForExport(term));
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="applicants-${encodeURIComponent(term)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
