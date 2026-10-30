import type { SiteData } from "./types";

const str = (value: unknown, max = 500) => String(value ?? "").trim().slice(0, max);
const id = (value: unknown) => str(value, 80).replace(/[^a-zA-Z0-9_-]/g, "");
const number = (value: unknown) => Math.max(0, Math.min(1000000, Number(value) || 0));
const money = (value: unknown) => Math.max(-1000000000, Math.min(1000000000, Math.trunc(Number(value) || 0)));
const url = (value: unknown) => {
  const raw = str(value, 500);
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : "";
  } catch { return ""; }
};
const instagramPostUrl = (value: unknown) => {
  const raw = str(value, 500);
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" || !["instagram.com", "www.instagram.com", "m.instagram.com"].includes(parsed.hostname)) return "";
    const match = parsed.pathname.match(/^\/(p|reel|tv)\/([a-zA-Z0-9_-]+)\/?$/);
    return match ? `https://www.instagram.com/${match[1]}/${match[2]}/` : "";
  } catch { return ""; }
};
const thumbnailUrl = (value: unknown, activityId: string) => {
  const raw = str(value, 500);
  if (raw === `/api/media/${activityId}` && activityId) return raw;
  return url(raw);
};
const staffImageUrl = (value: unknown, staffId: string) => {
  const raw = str(value, 500);
  if (raw === `/api/staff-media/${staffId}` && staffId) return raw;
  return url(raw);
};

export function sanitizeSiteData(value: unknown): SiteData {
  if (!value || typeof value !== "object") throw new Error("잘못된 데이터입니다.");
  const data = value as Record<string, unknown>;
  const list = (key: string) => (Array.isArray(data[key]) ? data[key] as Record<string, unknown>[] : []).slice(0, 200);
  return {
    siteName: str(data.siteName, 60),
    tagline: str(data.tagline, 160),
    introduction: str(data.introduction, 2000),
    contactEmail: str(data.contactEmail, 200),
    heroNotice: str(data.heroNotice, 300),
    bannerTitle: str(data.bannerTitle, 120),
    bannerSubtitle: str(data.bannerSubtitle, 200),
    memberCount: number(data.memberCount),
    foundedYear: number(data.foundedYear),
    noticeOn: data.noticeOn === true,
    noticeText: str(data.noticeText, 200),
    noticeUrl: url(data.noticeUrl),
    applicationUrl: url(data.applicationUrl),
    instagramUrl: url(data.instagramUrl),
    financeOn: data.financeOn !== false,
    currentTerm: str(data.currentTerm, 30),
    departments: list("departments").map((x) => ({ id: id(x.id), name: str(x.name, 80), description: str(x.description, 300), color: str(x.color, 30) })),
    activities: list("activities").map((x) => ({
      id: id(x.id), title: str(x.title, 120), date: str(x.date, 10), time: str(x.time, 30),
      place: str(x.place, 120), department: str(x.department, 80), description: str(x.description, 1200),
      capacity: number(x.capacity), status: x.status === "closed" ? "closed" : "open",
      published: x.published !== false,
      type: str(x.type, 40), review: str(x.review, 10000), author: str(x.author, 80),
      participants: number(x.participants),
      images: (Array.isArray(x.images) ? x.images : []).slice(0, 10).map(url).filter(Boolean),
      sourceUrl: url(x.sourceUrl), folderUrl: url(x.folderUrl),
      thumbnailUrl: thumbnailUrl(x.thumbnailUrl, id(x.id)), instagramUrl: instagramPostUrl(x.instagramUrl),
    })),
    financeReports: list("financeReports").map((x) => ({ id: id(x.id), month: str(x.month, 7), income: Math.max(0, money(x.income)), expense: Math.max(0, money(x.expense)), balance: money(x.balance), report: str(x.report, 10000), published: x.published === true })),
    staff: list("staff").map((x) => ({ id: id(x.id), term: str(x.term, 30), name: str(x.name, 80), role: str(x.role, 80), message: str(x.message, 300), imageUrl: staffImageUrl(x.imageUrl, id(x.id)), active: x.active === true })),
    history: list("history").map((x) => ({ id: id(x.id), year: str(x.year, 4), text: str(x.text, 300), order: number(x.order) })),
    ledger: list("ledger").map((x) => ({
      id: id(x.id), date: str(x.date, 10), category: str(x.category, 80), description: str(x.description, 300),
      amount: Math.max(-1000000000, Math.min(1000000000, Number(x.amount) || 0)), public: x.public === true,
    })),
    members: list("members").map((x) => ({ id: id(x.id), name: str(x.name, 80), department: str(x.department, 80), points: number(x.points) })),
    forms: list("forms").map((x) => ({ id: id(x.id), title: str(x.title, 120), description: str(x.description, 300), url: url(x.url) })),
    docs: list("docs").map((x) => ({ id: id(x.id), title: str(x.title, 120), description: str(x.description, 300), url: url(x.url) })),
    externalLinks: list("externalLinks").map((x) => ({ id: id(x.id), title: str(x.title, 120), description: str(x.description, 300), url: url(x.url) })),
  };
}
