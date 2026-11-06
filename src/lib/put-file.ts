// 브라우저 전용: 서명된 주소로 파일을 직접 올린다 (FN-P15a). 사이트 서버를 거치지 않으므로 서버 요청 크기 한도와 무관하다.
// 진행률이 필요해서 fetch 대신 XMLHttpRequest를 쓴다. 주소 · 파일 내용은 어디에도 기록하지 않는다.

export class PutFileError extends Error {
  constructor(
    readonly reason: "network" | "timeout" | "rejected",
    readonly status = 0,
  ) {
    super(reason);
  }
}

export function putFile(input: { url: string; headers: Record<string, string>; file: Blob; onProgress?: (percent: number) => void; timeoutMs?: number }): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", input.url);
    for (const [name, value] of Object.entries(input.headers)) xhr.setRequestHeader(name, value);
    xhr.timeout = input.timeoutMs ?? 10 * 60_000;
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) input.onProgress?.(Math.min(100, Math.round((event.loaded / event.total) * 100)));
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new PutFileError("rejected", xhr.status)));
    xhr.onerror = () => reject(new PutFileError("network"));
    xhr.ontimeout = () => reject(new PutFileError("timeout"));
    xhr.send(input.file);
  });
}
