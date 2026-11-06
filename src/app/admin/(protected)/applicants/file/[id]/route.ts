// FN-A11 지원서 내려받기: 운영진에게만 5분짜리 저장소 주소로 넘겨 준다. 버킷은 비공개라 이 경로 말고는 파일을 열 수 없다.
// proxy가 1차 관문이지만 여기서도 isAdmin()을 다시 본다. 서명된 주소는 캐시 · 로그에 남기지 않는다.
import { isAdmin } from "@/lib/auth/require-admin";
import { getApplicantFileUrl } from "@/lib/repo/applicants";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!(await isAdmin())) return new Response("Unauthorized", { status: 401 });
  const { id } = await params;
  let url: string | null;
  try {
    url = await getApplicantFileUrl(id);
  } catch (error) {
    console.warn("[admin:applicant-file]", error instanceof Error ? error.message : error);
    return new Response("지원서 저장소에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.", { status: 502, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  if (!url) return new Response("지원서 파일이 없어요(삭제됐거나 접수 번호가 달라요).", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
