import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";
import { getPublishedActivities } from "@/lib/repo/activities";
import { getSiteConfig } from "@/lib/repo/config";
import { getPublicNotices } from "@/lib/repo/notices";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = publicEnv.siteUrl.replace(/\/$/, "");
  const config = await getSiteConfig();
  const pages = ["", "/about", "/activities", "/schedule", "/privacy", ...(config.finance_on ? ["/finance"] : []), ...(config.recruit_on ? ["/recruit"] : []), ...(config.voice_on ? ["/voice", "/voice/wall"] : [])];
  const { items } = await getPublishedActivities(); // 공개 활동 전체(상세 주소)
  const notices = config.notices_on ? await getPublicNotices() : []; // 공지사항이 켜져 있을 때만
  return [
    ...pages.map((p) => ({ url: `${base}${p}` })),
    ...(config.notices_on ? [{ url: `${base}/notices` }] : []),
    ...items.map((a) => ({ url: `${base}/activities/${a.id}` })),
    ...notices.map((n) => ({ url: `${base}/notices/${n.id}` })),
  ];
}
