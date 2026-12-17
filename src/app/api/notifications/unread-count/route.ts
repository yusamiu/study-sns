import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { notifications } from "@/db/schema";
import { eq, and } from "drizzle-orm";

export async function GET() {
  const myUserId = await getCurrentUserId();
  if (!myUserId) {
    return Response.json({ count: 0 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const unread = await db
    .select()
    .from(notifications)
    .where(and(eq(notifications.userId, myUserId), eq(notifications.isRead, false)));

  return Response.json({ count: unread.length });
}