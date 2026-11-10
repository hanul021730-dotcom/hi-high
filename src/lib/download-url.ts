// SCR-P07 STEP 1 양식 내려받기 (FN-P15): 운영진이 넣은 공유 링크를 바로 내려받는 주소로 바꾼다.
// 구글 드라이브 파일 → uc?export=download, 구글 문서 · 스프레드시트 · 프레젠테이션 → export(docx · xlsx · pptx). 그 밖의 주소는 그대로.
const DOCS_EXPORT: Record<string, string> = { document: "docx", spreadsheets: "xlsx", presentation: "pptx" };

export function toDownloadUrl(raw: string): string {
  const value = raw.trim();
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return value;
  }
  if (url.protocol !== "https:") return value;

  if (url.hostname === "docs.google.com") {
    const m = /^\/(document|spreadsheets|presentation)\/d\/([A-Za-z0-9_-]{20,})/.exec(url.pathname);
    if (m) return `https://docs.google.com/${m[1]}/d/${m[2]}/export?format=${DOCS_EXPORT[m[1]!]}`;
    return value;
  }
  if (url.hostname === "drive.google.com") {
    const id = /^\/file\/d\/([A-Za-z0-9_-]{20,})/.exec(url.pathname)?.[1] ?? (/^\/(open|uc)$/.test(url.pathname) ? url.searchParams.get("id") : null);
    if (id && /^[A-Za-z0-9_-]{20,}$/.test(id)) return `https://drive.google.com/uc?export=download&id=${id}`;
  }
  return value;
}
