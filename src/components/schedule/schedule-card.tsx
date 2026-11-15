// SCR-P06 일정 카드(이달의 활동). 2026-11-15: 활동명 → 장소 · 시간 → 분류 · 모집 상태 순서로 통일(이름이 가장 크게, 나머지는 보조).
import { parseDate, weekdayOf } from "@/lib/format";
import type { ScheduleItem } from "@/lib/schemas/schedule";

export function ScheduleCard({ item, applyUrl }: { item: ScheduleItem; applyUrl: string }) {
  const d = parseDate(item.date);
  return (
    <article className="activity-card schedule-card">
      <div className="activity-date">
        <strong>{d ? d.d : "—"}</strong>
        <span>{d ? `${d.m}월 (${weekdayOf(item.date)})` : "일정 미정"}</span>
      </div>
      <div className="activity-content">
        <h3>{item.title}</h3>
        <p className="schedule-card-meta">
          <span>{item.place ?? "장소 미정"}</span>
          <span>{item.startTime ?? "시간 미정"}</span>
        </p>
        <div className="tag-row">
          <span className="tag">{item.kind}</span>
          {item.unlisted && <span className="tag tag-gray">공개 전</span>}
          {item.recruiting !== null && <span className={item.recruiting ? "tag tag-green" : "tag tag-gray"}>{item.recruiting ? "모집 중" : "마감"}</span>}
        </div>
      </div>
      {/* 공개 전 활동은 신청 사이트에 아직 없어서 링크를 두지 않는다 (BL-53) */}
      {!item.unlisted && (
        <a className="round-arrow" href={applyUrl} target="_blank" rel="noopener noreferrer" aria-label={`${item.title} 신청 사이트에서 보기`}>
          ↗
        </a>
      )}
    </article>
  );
}
