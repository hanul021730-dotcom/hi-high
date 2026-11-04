import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";
import { getPublishedActivities } from "@/lib/repo/activities";
import { getSiteConfig } from "@/lib/repo/config";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = publicEnv.siteUrl.replace(/\/$/, "");
  const config = await getSiteConfig();
  const pages = ["", "/about", "/activities", "/schedule", "/privacy", ...(config.finance_on ? ["/finance"] : []), ...(config.recruit_on ? ["/recruit"] : []), ...(config.voice_on ? ["/voice", "/voice/wall"] : [])];
  const { items } = await getPublishedActivities(); // 공개 활동 전체(상세 주소)
  return [...pages.map((p) => ({ url: `${base}${p}` })), ...items.map((a) => ({ url: `${base}/activities/${a.id}` }))];
}
