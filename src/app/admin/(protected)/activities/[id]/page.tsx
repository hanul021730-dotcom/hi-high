// SCR-A08 활동 수정 (FN-A12): 글 · 부서 · 인스타 주소 · 사진 · 대표 사진.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActivityEditor } from "@/components/admin/activity-editor";
import { isSheetsConfigured, isUploadConfigured } from "@/lib/env";
import { todayKST } from "@/lib/format";
import { getActivityForAdmin } from "@/lib/repo/activities";
import { listPhotosForAdmin } from "@/lib/repo/uploads";
import { ACTIVITY_ID_RE } from "@/lib/schemas/activity";
import { ACTIVITY_DEPT_CHOICES, ACTIVITY_TYPES, deptLabel } from "@/lib/schemas/common";

export const metadata: Metadata = { title: "활동 수정", robots: { index: false, follow: false } };
export const maxDuration = 60;

export default async function EditActivity({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ msg?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!ACTIVITY_ID_RE.test(id)) notFound();
  const activity = await getActivityForAdmin(id);
  if (!activity) notFound();
  const photos = isSheetsConfigured() ? await listPhotosForAdmin(activity.folderId) : [];

  return (
    <>
      <header className="admin-top">
        {/* BL-83: 제목 옆 [×] — 활동 검수 목록으로 돌아간다 */}
        <div className="admin-top-title">
          <div>
            <p className="eyebrow">HIHIGH ADMIN</p>
            <h1>활동 수정</h1>
          </div>
          <Link className="admin-close" href="/admin/activities" aria-label="닫고 활동 검수로 돌아가기">
            ×
          </Link>
        </div>
      </header>
      {sp.msg && (
        <div className="admin-message" role="status">
          {sp.msg}
        </div>
      )}
      <ActivityEditor
        key={`${activity.updatedAt}-${photos.map((p) => p.id).join(",")}`}
        mode="edit"
        initial={{
          id: activity.id,
          title: activity.title,
          dept: activity.dept,
          type: activity.type,
          date: activity.date,
          participants: activity.participants,
          author: activity.author,
          body: activity.body,
          instagramUrl: activity.instagramUrl ?? "",
          published: activity.published,
          coverFileName: activity.coverFileName,
          folderUrl: activity.folderUrl,
        }}
        photos={photos.map((p) => ({ fileId: p.id, name: p.name }))}
        deptChoices={ACTIVITY_DEPT_CHOICES.map((d) => ({ value: d, label: deptLabel(d) }))}
        types={ACTIVITY_TYPES}
        uploadReady={isSheetsConfigured() && isUploadConfigured()}
        today={todayKST()}
      />
    </>
  );
}
