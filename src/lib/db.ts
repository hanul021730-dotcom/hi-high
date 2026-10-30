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

function refreshLegacyDepartments(data: SiteData): SiteData {
  const previous = [
    { id: "planning", name: "기획팀", description: "아이디어를 활동으로 바꾸고 현장을 준비해요." },
    { id: "design", name: "디자인팀", description: "하이하이의 이야기를 보기 좋게 전해요." },
    { id: "operation", name: "운영팀", description: "일정과 참여 과정을 매끄럽게 연결해요." },
  ];
  const renamed = new Map<string, string>();
  const departments = data.departments.map((department) => {
    if (department.id === "operation" && department.name === "홍보부" && department.description === "활동 카드뉴스를 만들고 기자단으로 현장의 이야기를 전해요.") {
      return { ...department, description: seed.departments.find((item) => item.id === "operation")?.description ?? department.description };
    }
    const old = previous.find((item) => item.id === department.id && item.name === department.name);
    const current = seed.departments.find((item) => item.id === department.id);
    if (!old || !current) return department;
    renamed.set(old.name, current.name);
    return {
      ...department,
      name: current.name,
      description: department.description === old.description ? current.description : department.description,
    };
  });
  if (!renamed.size && departments.every((department, index) => department === data.departments[index])) return data;
  return {
    ...data,
    departments,
    activities: data.activities.map((activity) => ({ ...activity, department: renamed.get(activity.department) ?? activity.department })),
    members: data.members.map((member) => ({ ...member, department: renamed.get(member.department) ?? member.department })),
  };
}

export async function getSiteData(): Promise<SiteData> {
  if (!databaseConfigured()) return structuredClone(seed);
  const rows = await db()`SELECT content FROM site_state WHERE id = 1`;
  if (!rows.length) return structuredClone(seed);
  const stored = rows[0].content as Partial<SiteData>;
  return refreshLegacyDepartments({ ...structuredClone(seed), ...stored });
}

export async function saveSiteData(data: SiteData) {
  await db()`
    INSERT INTO site_state (id, content, updated_at)
    VALUES (1, ${db().json(data)}, NOW())
    ON CONFLICT (id) DO UPDATE SET content = EXCLUDED.content, updated_at = NOW()
  `;
}

export async function saveActivityThumbnail(activityId: string, contentType: string, bytes: Uint8Array) {
  await db()`
    INSERT INTO activity_media (activity_id, content_type, image_bytes, updated_at)
    VALUES (${activityId}, ${contentType}, ${Buffer.from(bytes)}, NOW())
    ON CONFLICT (activity_id) DO UPDATE SET content_type = EXCLUDED.content_type,
      image_bytes = EXCLUDED.image_bytes, updated_at = NOW()
  `;
}

export async function getActivityThumbnail(activityId: string) {
  const rows = await db()`SELECT content_type, image_bytes FROM activity_media WHERE activity_id = ${activityId}`;
  if (!rows.length) return null;
  return { contentType: String(rows[0].content_type), bytes: rows[0].image_bytes as Uint8Array };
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
