import { readFile } from "node:fs/promises";
import postgres from "postgres";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL이 비어 있습니다. .env.local에 PostgreSQL 연결 주소를 설정해 주세요.");
  process.exit(1);
}

const sql = postgres(process.env.DATABASE_URL, { max: 1, idle_timeout: 5 });

try {
  const schema = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
  const statements = schema.split(/;\s*(?:\r?\n|$)/).map((statement) => statement.trim()).filter(Boolean);
  for (const statement of statements) await sql.unsafe(statement);
  const rows = await sql`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name IN ('site_state', 'activity_applications', 'activity_media')
  `;
  if (rows.length !== 3) throw new Error("필요한 테이블을 모두 확인하지 못했습니다.");
  console.log("데이터베이스 연결과 3개 테이블을 확인했습니다.");
} catch (error) {
  console.error("데이터베이스 설정에 실패했습니다:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await sql.end();
}
