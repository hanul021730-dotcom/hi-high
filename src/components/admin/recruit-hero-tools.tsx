"use client";
// SCR-A13 모집 첫 화면 사진 (FN-A17) — 꼭 필요한 클라이언트 조각 두 개.
// ① HeroUploader: 고른 사진을 브라우저에서 1MB 이하로 줄여 한 장씩 올린다(서버 액션 한도).
// ② FocusPicker: 사진을 눌러 중심점을 찍으면 휴대폰(세로) · 데스크톱(가로) 미리보기가 바로 바뀐다. 저장은 바깥 <form action>.
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ActionResult } from "@/lib/types";
import { shrinkImage } from "@/lib/shrink-image";
import styles from "./recruit-hero-tools.module.css";

export function HeroUploader({ upload, remaining }: { upload: (form: FormData) => Promise<ActionResult>; remaining: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  async function onPick(files: FileList | null) {
    if (!files?.length || busy) return;
    const list = [...files].slice(0, remaining);
    setBusy(true);
    setStatus(null);
    let done = 0;
    let error: string | null = null;
    for (const [i, file] of list.entries()) {
      setStatus({ tone: "ok", text: `${list.length}장 중 ${i + 1}번째를 올리는 중이에요…` });
      try {
        const form = new FormData();
        form.set("file", await shrinkImage(file));
        const result = await upload(form);
        if (!result.ok) throw new Error(result.message);
        done += 1;
      } catch (e) {
        error = e instanceof Error ? e.message : "올리지 못했어요.";
        break;
      }
    }
    setBusy(false);
    const skipped = files.length - list.length;
    if (error) setStatus({ tone: "error", text: `${done}장을 올렸어요. ${error}` });
    else if (skipped > 0) setStatus({ tone: "error", text: `${done}장을 올렸어요. 최대 장수를 넘는 ${skipped}장은 올리지 않았어요.` });
    else setStatus({ tone: "ok", text: `${done}장을 올렸어요. 모집 페이지에 바로 반영돼요.` });
    router.refresh();
  }

  return (
    <div className={styles.uploader}>
      <label className={styles.pick} data-busy={busy || undefined}>
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy || remaining <= 0} onChange={(e) => onPick(e.currentTarget.files)} />
        <span>{remaining <= 0 ? "최대 장수까지 올렸어요" : busy ? "올리는 중…" : "사진 고르기"}</span>
      </label>
      {status && (
        <p className={styles.status} data-tone={status.tone} role={status.tone === "error" ? "alert" : "status"}>
          {status.text}
        </p>
      )}
    </div>
  );
}

export function FocusPicker({ src, x: x0, y: y0, label }: { src: string; x: number; y: number; label: string }) {
  const [pos, setPos] = useState({ x: x0, y: y0 });
  const objectPosition = `${pos.x}% ${pos.y}%`;

  function pick(event: React.PointerEvent<HTMLButtonElement>) {
    const r = event.currentTarget.getBoundingClientRect();
    const x = Math.round(((event.clientX - r.left) / r.width) * 100);
    const y = Math.round(((event.clientY - r.top) / r.height) * 100);
    setPos({ x: Math.min(100, Math.max(0, x)), y: Math.min(100, Math.max(0, y)) });
  }

  return (
    <div className={styles.focus}>
      <div className={styles.source}>
        <button type="button" className={styles.sourceBtn} onPointerDown={pick} aria-label={`${label}: 눌러서 중심점 고르기`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- /api/img 중계 사진을 원본 비율로 보여 주는 운영진 미리보기 */}
          <img src={src} alt={label} />
          <span className={styles.dot} style={{ left: `${pos.x}%`, top: `${pos.y}%` }} aria-hidden />
        </button>
        <p className="muted">얼굴이 있는 곳을 눌러 주세요.</p>
      </div>
      <div className={styles.previews} aria-label="미리보기">
        <figure className={styles.phone}>
          {/* eslint-disable-next-line @next/next/no-img-element -- 휴대폰 화면 비율 미리보기 */}
          <img src={src} alt="" style={{ objectPosition }} />
          <figcaption>휴대폰</figcaption>
        </figure>
        <figure className={styles.desktop}>
          {/* eslint-disable-next-line @next/next/no-img-element -- 데스크톱 화면 비율 미리보기 */}
          <img src={src} alt="" style={{ objectPosition }} />
          <figcaption>데스크톱</figcaption>
        </figure>
      </div>
      <div className={styles.numbers}>
        <label>
          가로 %
          <input name="x" type="number" min={0} max={100} value={pos.x} onChange={(e) => setPos((p) => ({ ...p, x: Number(e.currentTarget.value) }))} inputMode="numeric" />
        </label>
        <label>
          세로 %
          <input name="y" type="number" min={0} max={100} value={pos.y} onChange={(e) => setPos((p) => ({ ...p, y: Number(e.currentTarget.value) }))} inputMode="numeric" />
        </label>
      </div>
    </div>
  );
}
