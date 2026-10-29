import postgres from "postgres";
import { seed } from "./seed";
import type { Application, SiteData } from "./types";

let client: ReturnType<typeof postgres> | undefined;

function db() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not configured");
  client ??= postgres(url, { max: 5, idle_timeout: 20 });
  return client;
}

export function databaseConfigured() {
  return Boolean(process.env.DATABASE_URL);
}

export async function getSiteData(): Promise<SiteData> {
  if (!databaseConfigured()) return structuredClone(seed);
  const rows = await db()`SELECT content FROM site_state WHERE id = 1`;
  return rows.length ? (rows[0].content as SiteData) : structuredClone(seed);
}

export async function saveSiteData(data: SiteData) {
  await db()`
    INSERT INTO site_state (id, content, updated_at)
    VALUES (1, ${db().json(data)}, NOW())
    ON CONFLICT (id) DO UPDATE SET content = EXCLUDED.content, updated_at = NOW()
  `;
}

export async function createApplication(input: {
  activityId: string;
  activityTitle: string;
  applicantName: string;
  contact: string;
  note: string;
}) {
  await db()`
    INSERT INTO activity_applications (activity_id, activity_title, applicant_name, contact, note)
    VALUES (${input.activityId}, ${input.activityTitle}, ${input.applicantName}, ${input.contact}, ${input.note})
  `;
}

export async function getApplications(): Promise<Application[]> {
  const rows = await db()`
    SELECT id, activity_id, activity_title, applicant_name, contact, note, status, created_at
    FROM activity_applications ORDER BY created_at DESC LIMIT 500
  `;
  return rows.map((row) => ({
    id: Number(row.id),
    activityId: row.activity_id,
    activityTitle: row.activity_title,
    applicantName: row.applicant_name,
    contact: row.contact,
    note: row.note,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
  }));
}

export async function setApplicationStatus(id: number, status: "pending" | "approved" | "rejected") {
  const rows = await db()`UPDATE activity_applications SET status = ${status} WHERE id = ${id} RETURNING id`;
  return rows.length > 0;
}
