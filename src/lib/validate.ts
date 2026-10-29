import type { SiteData } from "./types";

const str = (value: unknown, max = 500) => String(value ?? "").trim().slice(0, max);
const id = (value: unknown) => str(value, 80).replace(/[^a-zA-Z0-9_-]/g, "");
const number = (value: unknown) => Math.max(0, Math.min(1000000, Number(value) || 0));
const url = (value: unknown) => {
  const raw = str(value, 500);
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : "";
  } catch { return ""; }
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
    departments: list("departments").map((x) => ({ id: id(x.id), name: str(x.name, 80), description: str(x.description, 300), color: str(x.color, 30) })),
    activities: list("activities").map((x) => ({
      id: id(x.id), title: str(x.title, 120), date: str(x.date, 10), time: str(x.time, 30),
      place: str(x.place, 120), department: str(x.department, 80), description: str(x.description, 1200),
      capacity: number(x.capacity), status: x.status === "closed" ? "closed" : "open",
    })),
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
