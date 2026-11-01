// FN-P05 · P09 활동 카드: 대표 사진 · 부서 뱃지 · 활동명 · 날짜. instagram_url이 있으면 날짜 옆에 작은 링크(카드 자체는 상세로).
import Link from "next/link";
import { DeptBadge } from "@/components/common";
import { formatShortDate } from "@/lib/format";
import type { ActivitySummary } from "@/lib/schemas/activity";

export function ActivityCard({ activity, priority = false }: { activity: ActivitySummary; priority?: boolean }) {
  return (
    <article className="archive-card">
      <Link href={`/activities/${activity.id}`} className="archive-link" aria-label={`${activity.title} 자세히 보기`}>
        <div className="archive-cover">
          {activity.coverFileId ? (
            // eslint-disable-next-line @next/next/no-img-element -- 드라이브 중계 경로라 next/image 최적화 대상이 아님
            <img src={`/api/img/${activity.coverFileId}?w=800`} alt={`${activity.title} 대표 사진`} loading={priority ? "eager" : "lazy"} />
          ) : (
            <div className="archive-cover-empty" aria-hidden>
              ✳
            </div>
          )}
        </div>
        <div className="archive-body">
          <div className="tag-row">
            <DeptBadge dept={activity.dept} />
            <span className="tag tag-gray">{activity.type}</span>
          </div>
          <h3>{activity.title}</h3>
        </div>
      </Link>
      <p className="archive-foot">
        <span>{formatShortDate(activity.date)}</span>
        {activity.instagramUrl && (
          <a href={activity.instagramUrl} target="_blank" rel="noopener noreferrer" className="archive-insta">
            인스타그램 ↗
          </a>
        )}
      </p>
    </article>
  );
}
