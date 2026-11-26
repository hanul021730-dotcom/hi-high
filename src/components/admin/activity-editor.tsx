"use client";
// SCR-A08 활동 쓰기 · 수정 (FN-A12). 카페 글쓰기처럼 제목 · 정보 · 본문 · 사진을 한 화면에서.
// 저장 순서: 글(폴더 · 시트) → 인스타 게시물 사진 전부(실패 시 직접 추가) → 사진을 한 장씩(서버 액션 1MB 한도) → 대표 사진.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  createActivityAction,
  importInstagramPhotosAction,
  setActivityCoverAction,
  trashActivityPhotoAction,
  updateActivityAction,
  uploadActivityPhotoAction,
} from "@/app/admin/(protected)/activities/editor-actions";
import { ACTIVITY_BODY_MAX } from "@/lib/schemas/activity";
import { shrinkImage } from "@/lib/shrink-image";
import styles from "./activity-editor.module.css";

export type EditorInitial = {
  id: string;
  title: string;
  dept: string;
  type: string;
  date: string;
  participants: number | null;
  author: string;
  body: string;
  instagramUrl: string;
  published: boolean;
  coverFileName: string | null;
  folderUrl: string;
};
export type EditorPhoto = { fileId: string; name: string };

type Pending = {
  key: string;
  file: File;
  preview: string;
  status: "waiting" | "uploading" | "done" | "error";
  error?: string;
};

type Props = {
  mode: "create" | "edit";
  initial?: EditorInitial;
  photos?: EditorPhoto[];
  deptChoices: { value: string; label: string }[];
  types: readonly string[];
  uploadReady: boolean;
  today: string;
};

type Fields = {
  title: string;
  dept: string;
  type: string;
  date: string;
  participants: string;
  author: string;
  body: string;
  instagramUrl: string;
};

export function ActivityEditor({ mode, initial, photos = [], deptChoices, types, uploadReady, today }: Props) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [fields, setFields] = useState<Fields>({
    title: initial?.title ?? "",
    dept: deptChoices.some((d) => d.value === initial?.dept) ? initial!.dept : "",
    type: initial?.type ?? "봉사",
    date: initial?.date ?? today,
    participants: initial?.participants == null ? "" : String(initial.participants),
    author: initial?.author ?? "",
    body: initial?.body ?? "",
    instagramUrl: initial?.instagramUrl ?? "",
  });
  const [pending, setPending] = useState<Pending[]>([]);
  const [pendingCover, setPendingCover] = useState<string | null>(null);
  const [importInstagram, setImportInstagram] = useState(true);
  const [publish, setPublish] = useState(false);
  const [faceCheck, setFaceCheck] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const cover = initial?.coverFileName ?? null;
  const currentCover = useMemo(() => (pendingCover ? null : (photos.find((p) => p.name === cover) ?? photos[0] ?? null)), [photos, cover, pendingCover]);
  const instagramSaved = (initial?.instagramUrl ?? "") !== "" && fields.instagramUrl.trim() === initial?.instagramUrl;

  useEffect(() => () => pending.forEach((p) => URL.revokeObjectURL(p.preview)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (key: keyof Fields) => (event: { target: { value: string } }) => {
    setFields((f) => ({ ...f, [key]: event.target.value }));
    setFieldErrors((e) => ({ ...e, [key]: "" }));
  };

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const accepted = Array.from(list).filter((f) => f.type.startsWith("image/") || /\.hei[cf]$/i.test(f.name));
    setPending((p) => [
      ...p,
      ...accepted.map((file) => ({ key: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`, file, preview: URL.createObjectURL(file), status: "waiting" as const })),
    ]);
    if (fileInput.current) fileInput.current.value = "";
  };

  const removePending = (key: string) => {
    setPending((p) => {
      const item = p.find((x) => x.key === key);
      if (item) URL.revokeObjectURL(item.preview);
      return p.filter((x) => x.key !== key);
    });
    if (pendingCover === key) setPendingCover(null);
  };

  const payload = () => ({
    title: fields.title,
    dept: fields.dept,
    type: fields.type,
    date: fields.date,
    participants: fields.participants,
    author: fields.author,
    body: fields.body,
    instagramUrl: fields.instagramUrl,
  });

  /** 인스타 게시물 사진을 묶음으로 끝까지 가져온다(요청 하나가 시간 제한에 걸리지 않게). */
  const importAllInstagram = async (id: string): Promise<{ count: number; error?: string; note?: string }> => {
    let offset: number | null = 0;
    let count = 0;
    let note: string | undefined;
    while (offset !== null) {
      setBusy(count ? `인스타그램 사진을 가져오고 있어요… ${count}장 완료` : "인스타그램 게시물 사진을 가져오고 있어요…");
      const r = await importInstagramPhotosAction({ id, offset });
      if (!r.ok) return { count, error: count ? `인스타 사진 ${count}장까지 가져오고 멈췄어요. ${r.message}` : r.message };
      count = r.data?.count ?? count;
      note = r.data?.note ?? note;
      offset = r.data?.next ?? null;
      if (r.data?.total) setBusy(`인스타그램 사진을 가져오고 있어요… ${count}/${r.data.total}장`);
    }
    return { count, note };
  };

  /** 기다리는 사진을 한 장씩 올린다. 대표로 고른 사진의 저장 이름을 돌려준다. */
  const uploadAll = async (id: string, startOrder: number): Promise<{ failed: number; coverName: string | null }> => {
    let failed = 0;
    let coverName: string | null = null;
    let order = startOrder;
    for (const item of pending) {
      if (item.status === "done") continue;
      setPending((p) => p.map((x) => (x.key === item.key ? { ...x, status: "uploading", error: undefined } : x)));
      try {
        const small = await shrinkImage(item.file);
        const form = new FormData();
        form.set("id", id);
        form.set("order", String(order));
        form.set("file", small);
        const result = await uploadActivityPhotoAction(form);
        if (!result.ok) throw new Error(result.message);
        order += 1;
        if (item.key === pendingCover) coverName = result.data?.name ?? null;
        setPending((p) => p.map((x) => (x.key === item.key ? { ...x, status: "done" } : x)));
      } catch (e) {
        failed += 1;
        setPending((p) => p.map((x) => (x.key === item.key ? { ...x, status: "error", error: e instanceof Error ? e.message : "올리지 못했어요" } : x)));
      }
    }
    return { failed, coverName };
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setFieldErrors({});
    const notes: string[] = [];

    if (mode === "create") {
      setBusy("글을 저장하고 있어요…");
      const created = await createActivityAction({ ...payload(), publish, faceCheckConfirmed: faceCheck });
      if (!created.ok) {
        setBusy(null);
        setError(created.message);
        setFieldErrors(created.fieldErrors ?? {});
        return;
      }
      const id = created.data!.id;
      let imported = 0;
      if (fields.instagramUrl.trim() && importInstagram) {
        const r = await importAllInstagram(id);
        imported = r.count;
        if (r.error) notes.push(r.error);
        if (r.note) notes.push(r.note);
      }
      if (pending.length) {
        setBusy(`사진 ${pending.length}장을 올리고 있어요…`);
        const { failed, coverName } = await uploadAll(id, 1);
        if (failed) notes.push(`사진 ${failed}장은 올리지 못했어요. 수정 화면에서 다시 올려 주세요.`);
        if (coverName) {
          const c = await setActivityCoverAction({ id, fileName: coverName });
          if (!c.ok) notes.push(c.message);
        }
      }
      const msg = [publish ? "활동을 올리고 바로 공개했어요." : "활동을 저장했어요. 검수 대기에 있어요.", imported ? `인스타 사진 ${imported}장을 가져왔어요(첫 장이 대표).` : "", ...notes].filter(Boolean).join(" ");
      router.push(`/admin/activities/${id}?msg=${encodeURIComponent(msg)}`);
      return;
    }

    const id = initial!.id;
    setBusy("저장하고 있어요…");
    const updated = await updateActivityAction({ id, ...payload() });
    if (!updated.ok) {
      setBusy(null);
      setError(updated.message);
      setFieldErrors(updated.fieldErrors ?? {});
      return;
    }
    if (updated.data?.note) notes.push(updated.data.note);
    if (pending.some((p) => p.status !== "done")) {
      setBusy("사진을 올리고 있어요…");
      const { failed, coverName } = await uploadAll(id, photos.length + 1);
      if (failed) notes.push(`사진 ${failed}장은 올리지 못했어요. 다시 저장해 주세요.`);
      if (coverName) {
        const c = await setActivityCoverAction({ id, fileName: coverName });
        if (!c.ok) notes.push(c.message);
        else setPendingCover(null);
      }
    }
    setBusy(null);
    setPending((p) => p.filter((x) => x.status !== "done"));
    setMessage(["저장했어요. 사이트에 바로 반영돼요.", ...notes].join(" "));
    router.refresh();
  };

  const makeCover = async (photo: EditorPhoto) => {
    if (!initial) return;
    setBusy("대표 사진을 바꾸고 있어요…");
    const r = await setActivityCoverAction({ id: initial.id, fileName: photo.name });
    setBusy(null);
    if (r.ok) {
      setPendingCover(null);
      setMessage("대표 사진을 바꿨어요.");
      router.refresh();
    } else setError(r.message);
  };

  const trash = async (photo: EditorPhoto) => {
    if (!initial) return;
    setConfirmDelete(null);
    setBusy("사진을 지우고 있어요…");
    const r = await trashActivityPhotoAction({ id: initial.id, fileId: photo.fileId });
    setBusy(null);
    if (r.ok) {
      setMessage("사진을 지웠어요. 드라이브 휴지통에서 30일 안에 되살릴 수 있어요.");
      router.refresh();
    } else setError(r.message);
  };

  const pullInstagram = async () => {
    if (!initial) return;
    setError(null);
    const r = await importAllInstagram(initial.id);
    setBusy(null);
    if (r.count) {
      setPendingCover(null);
      setMessage(`인스타 사진 ${r.count}장을 가져왔어요. 첫 장이 대표 사진이에요. ${r.note ?? "사진은 드라이브 홍보부 폴더에 저장했어요."}`);
      router.refresh();
    }
    if (r.error) setError(r.error);
  };

  const err = (key: string) => (fieldErrors[key] ? <span className={styles.fieldError}>{fieldErrors[key]}</span> : null);
  const locked = busy !== null;

  return (
    <form className={styles.editor} onSubmit={submit} aria-busy={locked}>
      {!uploadReady && (
        <div className="admin-alert" role="alert">
          사진 저장 창구(Apps Script)가 아직 연결되지 않았어요. {mode === "create" ? "새 활동을 쓰려면" : "사진을 올리려면"} 환경변수 APPS_SCRIPT_UPLOAD_URL · APPS_SCRIPT_UPLOAD_SECRET이 필요해요.
        </div>
      )}

      <div className={styles.paper}>
        <label className={styles.titleField}>
          <span className={styles.srOnly}>제목</span>
          <input value={fields.title} onChange={set("title")} placeholder="제목을 입력해 주세요" maxLength={60} required aria-invalid={!!fieldErrors.title} />
          <small>{fields.title.length}/60</small>
        </label>
        {err("title")}

        <div className={styles.meta}>
          <label>
            부서
            <select value={fields.dept} onChange={set("dept")} required aria-invalid={!!fieldErrors.dept}>
              <option value="" disabled>
                {initial && !fields.dept ? `예전 부서 ${initial.dept}, 새로 골라 주세요` : "골라 주세요"}
              </option>
              {deptChoices.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
            {err("dept")}
          </label>
          <label>
            종류
            <select value={fields.type} onChange={set("type")}>
              {types.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label>
            활동일
            <input type="date" value={fields.date} onChange={set("date")} required />
            {err("date")}
          </label>
          <label>
            참여 인원
            <input type="number" inputMode="numeric" min={0} max={9999} value={fields.participants} onChange={set("participants")} placeholder="선택" />
            {err("participants")}
          </label>
          <label>
            작성자
            <input value={fields.author} onChange={set("author")} maxLength={40} placeholder="예: 봉사부장 김하이" required />
            {err("author")}
          </label>
        </div>

        <label className={styles.instagram}>
          인스타그램 게시물 주소 <span>카드를 누르면 이 게시물로 연결돼요</span>
          <span className={styles.instagramRow}>
            <input type="url" inputMode="url" value={fields.instagramUrl} onChange={set("instagramUrl")} placeholder="https://www.instagram.com/p/…" maxLength={300} aria-invalid={!!fieldErrors.instagramUrl} />
            {mode === "edit" && (
              <button type="button" className="button button-white" onClick={pullInstagram} disabled={locked || !uploadReady || !instagramSaved} title={instagramSaved ? "" : "주소를 먼저 저장해 주세요"}>
                인스타 사진 가져오기
              </button>
            )}
          </span>
          {err("instagramUrl")}
        </label>
        {mode === "create" && fields.instagramUrl.trim() !== "" && (
          <label className={styles.check}>
            <input type="checkbox" checked={importInstagram} onChange={(e) => setImportInstagram(e.target.checked)} /> 게시물 사진을 모두 가져오기 (장수 제한 없음 · 첫 장이 대표 사진 · 원본 비율 그대로 · 실패하면 아래에서 직접 추가)
          </label>
        )}

        <label className={styles.bodyField}>
          <span className={styles.srOnly}>본문</span>
          <textarea value={fields.body} onChange={set("body")} placeholder={"활동 이야기를 자유롭게 써 주세요.\n빈 줄을 넣으면 문단이 나뉘어요."} maxLength={ACTIVITY_BODY_MAX} />
          <small>
            {fields.body.length.toLocaleString()} / {ACTIVITY_BODY_MAX.toLocaleString()}
          </small>
        </label>
        {err("body")}

        <section className={styles.photos} aria-labelledby="photo-heading">
          <header>
            <h2 id="photo-heading">
              사진 <span>{photos.length + pending.filter((p) => p.status !== "error").length}장</span>
            </h2>
            <p>대표 표시가 붙은 사진이 갤러리 카드에 보여요. 사진은 자르지 않고 원본 비율로 보여 줘요.</p>
          </header>
          <ul className={styles.grid}>
            {photos.map((photo) => {
              const isCover = currentCover?.fileId === photo.fileId;
              return (
                <li key={photo.fileId} className={isCover ? styles.cover : undefined}>
                  {/* 운영진 전용 미리보기(캐시 없음). 공개 전 사진이라 /api/img를 쓰지 않는다. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/admin-img/${photo.fileId}`} alt={photo.name} loading="lazy" />
                  <span className={styles.name}>{photo.name}</span>
                  <span className={styles.tools}>
                    {isCover ? (
                      <b>대표</b>
                    ) : (
                      <button type="button" onClick={() => makeCover(photo)} disabled={locked}>
                        대표로
                      </button>
                    )}
                    {confirmDelete === photo.fileId ? (
                      <button type="button" className={styles.danger} onClick={() => trash(photo)} disabled={locked}>
                        정말 지울까요?
                      </button>
                    ) : (
                      <button type="button" onClick={() => setConfirmDelete(photo.fileId)} disabled={locked || !uploadReady}>
                        삭제
                      </button>
                    )}
                  </span>
                </li>
              );
            })}
            {pending.map((item) => (
              <li key={item.key} className={`${pendingCover === item.key ? styles.cover : ""} ${styles[item.status]}`}>
                {/* 아직 올리기 전, 브라우저 안의 미리보기 */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.preview} alt={item.file.name} />
                <span className={styles.name}>{item.status === "error" ? item.error : item.status === "uploading" ? "올리는 중…" : item.status === "done" ? "올렸어요" : item.file.name}</span>
                <span className={styles.tools}>
                  {pendingCover === item.key ? (
                    <b>대표</b>
                  ) : (
                    <button type="button" onClick={() => setPendingCover(item.key)} disabled={locked || item.status === "done"}>
                      대표로
                    </button>
                  )}
                  <button type="button" onClick={() => removePending(item.key)} disabled={locked && item.status === "uploading"}>
                    빼기
                  </button>
                </span>
              </li>
            ))}
            <li className={styles.add}>
              <button type="button" onClick={() => fileInput.current?.click()} disabled={locked || !uploadReady}>
                사진 추가
                <small>여러 장 선택 가능</small>
              </button>
            </li>
          </ul>
          <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/heic" multiple hidden onChange={(e) => addFiles(e.target.files)} />
        </section>
      </div>

      <footer className={styles.footer}>
        {mode === "create" ? (
          <div className={styles.publish}>
            <label className={styles.check}>
              <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} /> 바로 공개하기
            </label>
            {publish && (
              <label className={styles.check}>
                <input type="checkbox" checked={faceCheck} onChange={(e) => setFaceCheck(e.target.checked)} required /> 사진 속 비동의자 · 외부인 얼굴을 확인했어요
              </label>
            )}
            {err("faceCheckConfirmed")}
          </div>
        ) : (
          <p className={styles.status}>
            {initial?.published ? "공개 중이에요" : "검수 대기 중이에요"} · 공개 전환은 검수 목록에서 해요
            {initial?.folderUrl && (
              <>
                {" · "}
                <a href={initial.folderUrl} target="_blank" rel="noopener noreferrer">
                  드라이브 폴더
                </a>
              </>
            )}
          </p>
        )}
        <div className={styles.actions}>
          <Link className="button button-white" href="/admin/activities">
            목록으로
          </Link>
          <button className="button button-dark" type="submit" disabled={locked || (mode === "create" && !uploadReady)}>
            {mode === "create" ? "등록하기" : "저장하기"}
          </button>
        </div>
      </footer>

      <div className={styles.live} role="status" aria-live="polite">
        {busy && <p className={styles.busy}>{busy}</p>}
        {message && !busy && <p className="admin-message">{message}</p>}
        {error && !busy && (
          <p className="admin-alert" role="alert">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}
