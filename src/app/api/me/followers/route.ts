import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { closeFriends, follows, users } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";

export async function GET() {
  const userId = await getCurrentUserId();
  if (!userId) return Response.json({ error: "ログインしてください" }, { status: 401 });
  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  const myFollow = alias(follows, "my_follow");
  const rows = await db.select({
    id: users.id,
    name: users.name,
    avatarUrl: users.avatarUrl,
    isCloseFriend: closeFriends.id,
    myFollowStatus: myFollow.status,
  })
    .from(follows)
    .innerJoin(users, eq(follows.followerId, users.id))
    .leftJoin(myFollow, and(eq(myFollow.followerId, userId), eq(myFollow.followingId, users.id)))
    .leftJoin(closeFriends, and(eq(closeFriends.userId, userId), eq(closeFriends.friendId, users.id)))
    .where(and(eq(follows.followingId, userId), eq(follows.status, "accepted")));
  return Response.json(rows.map((row) => ({
    ...row,
    isCloseFriend: Boolean(row.isCloseFriend),
    myFollowStatus: row.myFollowStatus ?? "none",
  })));
}
