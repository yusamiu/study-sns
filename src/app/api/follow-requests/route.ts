import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { follows, users } from "@/db/schema";
import { and, eq } from "drizzle-orm";

export async function GET() {
  const myUserId = await getCurrentUserId();
  if (!myUserId) {
    return Response.json({ error: "ログインしてください" }, { status: 401 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const requests = await db
    .select({
      followId: follows.id,
      fromUserId: users.id,
      fromUserName: users.name,
      createdAt: follows.createdAt,
    })
    .from(follows)
    .innerJoin(users, eq(follows.followerId, users.id))
    .where(and(eq(follows.followingId, myUserId), eq(follows.status, "pending")));

  return Response.json(requests);
}