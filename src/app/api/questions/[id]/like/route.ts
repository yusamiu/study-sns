import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { likes } from "@/db/schema";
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
    .from(likes)
    .where(and(eq(likes.questionId, id), eq(likes.userId, userId)));

  if (existingLikes.length > 0) {
    await db
      .delete(likes)
      .where(and(eq(likes.questionId, id), eq(likes.userId, userId)));

    return Response.json({ liked: false });
  } else {
    await db.insert(likes).values({
      id: randomUUID(),
      questionId: id,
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
    .from(likes)
    .where(eq(likes.questionId, id));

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
