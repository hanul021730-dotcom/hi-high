import type { Metadata } from "next";
import { getSiteData } from "@/lib/db";
import { ActivityCard, EmptyState, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "활동 아카이브" };
export const dynamic = "force-dynamic";

export default async function Activities() {
  const data = await getSiteData();
  const activities = [...data.activities].sort((a, b) => b.date.localeCompare(a.date));
  return <main><PageHeader eyebrow="ACTIVITIES" title="함께 만든 순간들" description="하이하이의 활동을 살펴보고 다음 활동에 참여해 보세요."/><section className="container section compact"><div className="activity-list">{activities.length ? activities.map((a) => <ActivityCard key={a.id} activity={a}/>) : <EmptyState title="아직 등록된 활동이 없어요" description="첫 활동이 등록되면 이곳에서 만날 수 있어요."/>}</div></section></main>;
}
