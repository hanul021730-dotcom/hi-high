// SCR-P05 지난 기수 로드맵 (FN-P12a): 기수별(접어 두기) · 시기별 비교. 서버 컴포넌트, 클라이언트 JS 없이 <details>.
import { formatMonth } from "@/lib/format";
import { compareByMonth, formatRoadmapRange, groupRoadmapByTerm, type RoadmapItem } from "@/lib/schemas/roadmap";

const KIND_TONE: Record<string, string> = { 봉사: "tag-gray", 버킷: "tag-gray" };

export function PastRoadmap({ items }: { items: RoadmapItem[] }) {
  const terms = groupRoadmapByTerm(items);
  const months = compareByMonth(items);
  return (
    <>
      <section className="container section compact" aria-labelledby="past-title">
        <div className="section-head">
          <div>
            <p className="eyebrow">PAST TERMS</p>
            <h2 id="past-title">지난 기수는 이렇게 보냈어요</h2>
            <p className="muted">기수를 눌러 달별 일정을 펼쳐 보세요. 다음 운영진이 “이맘때 무엇을 하지?”를 찾아볼 수 있어요.</p>
          </div>
        </div>
        <div className="rm-terms">
          {terms.map((t, i) => (
            <details key={t.term} className="rm-term" open={i === 0}>
              <summary>
                <strong>{t.term}기</strong>
                <span className="muted">
                  {formatMonth(t.from.slice(0, 7))} ~ {formatMonth(t.to.slice(0, 7))} · {t.count}건
                </span>
              </summary>
              <ol className="roadmap">
                {t.months.map((g) => (
                  <li key={g.month} className="roadmap-month">
                    <h3>{formatMonth(g.month)}</h3>
                    <ul>
                      {g.items.map((s) => (
                        <li key={s.id}>
                          <time dateTime={s.start}>{formatRoadmapRange(s.start, s.end)}</time>
                          <span>
                            {s.title} <span className={`tag ${KIND_TONE[s.kind] ?? "tag-green"}`}>{s.kind}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            </details>
          ))}
        </div>
      </section>

      <section className="container section compact" aria-labelledby="compare-title">
        <div className="section-head">
          <div>
            <p className="eyebrow">BY SEASON</p>
            <h2 id="compare-title">같은 달에는 무엇을 했나요?</h2>
            <p className="muted">모집 · 면접 · OT · 부서 · 행사는 일정으로, 봉사와 버킷은 횟수로 모아 기수를 나란히 보여 줘요.</p>
          </div>
        </div>
        <ol className="season-list">
          {months.map((m) => (
            <li key={m.month} className="season-month">
              <h3>{m.month}월</h3>
              <ul>
                {m.terms.map((t) => (
                  <li key={t.term}>
                    <strong>{t.term}기</strong>
                    <span className="season-text">
                      {t.key.length > 0 && <span>{t.key.map((k) => `${k.title} ${formatRoadmapRange(k.start, k.end)}`).join(" · ")}</span>}
                      {(t.volunteer > 0 || t.bucket > 0) && (
                        <span className="muted">
                          {[t.volunteer > 0 ? `봉사 ${t.volunteer}회` : "", t.bucket > 0 ? `버킷 ${t.bucket}회` : ""].filter(Boolean).join(" · ")}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
