import type { Metadata } from "next";
import Link from "next/link";
import { getSiteData } from "@/lib/db";
import { ActivityCard, EmptyState, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "활동 아카이브" };
export const dynamic = "force-dynamic";
type Filters = { dept?: string; year?: string; page?: string };

export default async function Activities({ searchParams }: { searchParams: Promise<Filters> }) {
  const [data, params] = await Promise.all([getSiteData(), searchParams]);
  const published = data.activities.filter((activity) => activity.published !== false && activity.title).sort((a, b) => b.date.localeCompare(a.date));
  const departments = [...new Set([...data.departments.map((department) => department.name), ...published.map((activity) => activity.department).filter(Boolean)])];
  const years = [...new Set(published.map((activity) => activity.date.slice(0, 4)).filter((year) => /^\d{4}$/.test(year)))].sort().reverse();
  const dept = departments.includes(params.dept || "") ? params.dept || "" : "";
  const year = years.includes(params.year || "") ? params.year || "" : "";
  const page = Math.min(100, Math.max(1, Number.parseInt(params.page || "1", 10) || 1));
  const filtered = published.filter((activity) => (!dept || activity.department === dept) && (!year || activity.date.startsWith(year)));
  const visible = filtered.slice(0, page * 12);
  const makeHref = (next: Filters) => {
    const query = new URLSearchParams();
    if (next.dept) query.set("dept", next.dept);
    if (next.year) query.set("year", next.year);
    if (next.page && next.page !== "1") query.set("page", next.page);
    return `/activities${query.size ? `?${query}` : ""}`;
  };

  return <main className="archive-page"><PageHeader eyebrow="OUR ARCHIVE" title="함께 만든 순간들" description="하이하이의 활동을 부서와 연도로 찾아보고, 사진을 누르면 인스타그램 게시글에서 더 자세히 만나보세요."/><section className="container section compact"><div className="archive-toolbar"><div className="archive-filters" aria-label="부서별 활동 필터"><Link href={makeHref({ year })} aria-current={!dept ? "page" : undefined} className={!dept ? "selected" : ""}>전체</Link>{departments.map((name) => <Link key={name} href={makeHref({ dept: name, year })} aria-current={dept === name ? "page" : undefined} className={dept === name ? "selected" : ""}>{name}</Link>)}</div><form action="/activities" className="archive-year"><label htmlFor="archive-year">연도</label>{dept && <input type="hidden" name="dept" value={dept}/>}<select id="archive-year" name="year" defaultValue={year}><option value="">전체 연도</option>{years.map((item) => <option key={item} value={item}>{item}년</option>)}</select><button type="submit">보기</button></form></div><p className="archive-count">{filtered.length}개의 활동 기록</p>{visible.length ? <div className="archive-grid">{visible.map((activity) => <ActivityCard key={activity.id} activity={activity}/>)}</div> : <EmptyState title={dept || year ? "조건에 맞는 활동이 없어요" : "아직 등록된 활동이 없어요"} description={dept || year ? "다른 부서나 연도를 선택해 보세요." : "첫 활동이 공개되면 이곳에서 만날 수 있어요."}/>}{(dept || year) && filtered.length === 0 && <Link className="archive-reset" href="/activities">필터 초기화</Link>}{visible.length < filtered.length && <Link className="archive-more" href={makeHref({ dept, year, page: String(page + 1) })}>더 보기</Link>}</section></main>;
}
