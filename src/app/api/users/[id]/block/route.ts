import { randomUUID } from "crypto";
import { and, eq, or } from "drizzle-orm";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { blocks, closeFriends, follows, users } from "@/db/schema";
import { getCurrentUserId } from "@/lib/session";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const viewerId = await getCurrentUserId();
  if (!viewerId) return Response.json({ error: "ログインしてください" }, { status: 401 });
  const { id: targetId } = await params;
  if (targetId === viewerId) return Response.json({ blockedByMe: false, blockedMe: false });

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  const relations = await db.select({ blockerId: blocks.blockerId }).from(blocks).where(or(
    and(eq(blocks.blockerId, viewerId), eq(blocks.blockedUserId, targetId)),
    and(eq(blocks.blockerId, targetId), eq(blocks.blockedUserId, viewerId))
  ));
  return Response.json({
    blockedByMe: relations.some((row) => row.blockerId === viewerId),
    blockedMe: relations.some((row) => row.blockerId === targetId),
  });
}

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blockerId = await getCurrentUserId();
  if (!blockerId) return Response.json({ error: "ログインしてください" }, { status: 401 });
  const { id: blockedUserId } = await params;
  if (blockerId === blockedUserId) return Response.json({ error: "自分自身はブロックできません" }, { status: 400 });

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  const [target] = await db.select({ id: users.id }).from(users).where(eq(users.id, blockedUserId));
  if (!target) return Response.json({ error: "ユーザーが見つかりません" }, { status: 404 });

  const [existing] = await db.select({ id: blocks.id }).from(blocks).where(and(eq(blocks.blockerId, blockerId), eq(blocks.blockedUserId, blockedUserId)));
  if (!existing) {
    await db.insert(blocks).values({ id: randomUUID(), blockerId, blockedUserId, createdAt: new Date() });
  }

  // ブロックと同時に相互フォローと親しい友達の関係を解除する。
  await db.delete(follows).where(or(
    and(eq(follows.followerId, blockerId), eq(follows.followingId, blockedUserId)),
    and(eq(follows.followerId, blockedUserId), eq(follows.followingId, blockerId))
  ));
  await db.delete(closeFriends).where(or(
    and(eq(closeFriends.userId, blockerId), eq(closeFriends.friendId, blockedUserId)),
    and(eq(closeFriends.userId, blockedUserId), eq(closeFriends.friendId, blockerId))
  ));

  return Response.json({ blocked: true });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blockerId = await getCurrentUserId();
  if (!blockerId) return Response.json({ error: "ログインしてください" }, { status: 401 });
  const { id: blockedUserId } = await params;
  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  await db.delete(blocks).where(and(eq(blocks.blockerId, blockerId), eq(blocks.blockedUserId, blockedUserId)));
  return Response.json({ blocked: false });
}
