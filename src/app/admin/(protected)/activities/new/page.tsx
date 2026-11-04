// SCR-A07 활동 쓰기 (FN-A11): 운영진이 시트 대신 이 화면에서 새 활동을 올린다.
import type { Metadata } from "next";
import { ActivityEditor } from "@/components/admin/activity-editor";
import { isSheetsConfigured, isUploadConfigured } from "@/lib/env";
import { todayKST } from "@/lib/format";
import { MAX_PHOTOS } from "@/lib/repo/uploads";
import { ACTIVITY_DEPT_CHOICES, ACTIVITY_TYPES, deptLabel } from "@/lib/schemas/common";

export const metadata: Metadata = { title: "활동 쓰기", robots: { index: false, follow: false } };
// 인스타 썸네일 가져오기 · 사진 저장이 Apps Script를 거쳐 몇 초 걸린다.
export const maxDuration = 60;

export default function NewActivity() {
  return (
    <>
      <header className="admin-top">
        <div>
          <p className="eyebrow">HIHIGH ADMIN</p>
          <h1>활동 쓰기</h1>
        </div>
      </header>
      <ActivityEditor
        mode="create"
        deptChoices={ACTIVITY_DEPT_CHOICES.map((d) => ({ value: d, label: deptLabel(d) }))}
        types={ACTIVITY_TYPES}
        maxPhotos={MAX_PHOTOS}
        uploadReady={isSheetsConfigured() && isUploadConfigured()}
        today={todayKST()}
      />
    </>
  );
}
