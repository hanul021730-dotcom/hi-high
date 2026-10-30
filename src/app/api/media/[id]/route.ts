import { isAdmin } from "@/lib/auth";
import { databaseConfigured, getActivityThumbnail, getSiteData } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id) || !databaseConfigured()) return new Response(null, { status: 404 });
  try {
    const data = await getSiteData();
    const published = data.activities.some((activity) => activity.id === id && activity.published !== false && activity.thumbnailUrl === `/api/media/${id}`);
    if (!published && !(await isAdmin())) return new Response(null, { status: 404 });
    const media = await getActivityThumbnail(id);
    if (!media) return new Response(null, { status: 404 });
    return new Response(new Uint8Array(media.bytes), { headers: { "Content-Type": media.contentType, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return new Response(null, { status: 503 });
  }
}
