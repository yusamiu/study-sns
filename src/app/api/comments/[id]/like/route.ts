import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { commentLikes } from "@/db/schema";
import { randomUUID } from "crypto";
import { cookies } from "next/headers";
import { and, eq } from "drizzle-orm";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const cookieStore = await cookies();
  const userId = cookieStore.get("userId")?.value;

  if (!userId) {
    return Response.json({ error: "ログインしてください" }, { status: 401 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const existingLikes = await db
    .select()
    .from(commentLikes)
    .where(and(eq(commentLikes.commentId, id), eq(commentLikes.userId, userId)));

  if (existingLikes.length > 0) {
    await db
      .delete(commentLikes)
      .where(and(eq(commentLikes.commentId, id), eq(commentLikes.userId, userId)));

    return Response.json({ liked: false });
  } else {
    await db.insert(commentLikes).values({
      id: randomUUID(),
      commentId: id,
      userId,
      createdAt: new Date(),
    });

    return Response.json({ liked: true });
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const allLikes = await db
    .select()
    .from(commentLikes)
    .where(eq(commentLikes.commentId, id));

  const cookieStore = await cookies();
  const userId = cookieStore.get("userId")?.value;

  const likedByMe = userId
    ? allLikes.some((l) => l.userId === userId)
    : false;

  return Response.json({
    count: allLikes.length,
    likedByMe,
  });
}
