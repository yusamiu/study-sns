import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { closeFriends, follows } from "@/db/schema";
import { randomUUID } from "crypto";
import { and, eq } from "drizzle-orm";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) return Response.json({ error: "ログインしてください" }, { status: 401 });
  const { id: friendId } = await params;
  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  const [follow] = await db.select({ id: follows.id }).from(follows).where(and(
    eq(follows.followerId, userId), eq(follows.followingId, friendId), eq(follows.status, "accepted")
  ));
  if (!follow) return Response.json({ error: "フォロー中のユーザーだけ親しい友達に追加できます" }, { status: 400 });
  const [existing] = await db.select({ id: closeFriends.id }).from(closeFriends).where(and(
    eq(closeFriends.userId, userId), eq(closeFriends.friendId, friendId)
  ));
  if (existing) {
    await db.delete(closeFriends).where(eq(closeFriends.id, existing.id));
    return Response.json({ isCloseFriend: false });
  }
  await db.insert(closeFriends).values({ id: randomUUID(), userId, friendId, createdAt: new Date() });
  return Response.json({ isCloseFriend: true });
}
