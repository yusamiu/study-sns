import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { comments } from "@/db/schema";
import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";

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

  const { body } = await request.json();

  if (!body) {
    return Response.json({ error: "コメント内容は必須です" }, { status: 400 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const newComment = {
    id: randomUUID(),
    questionId: id,
    userId,
    body,
    createdAt: new Date(),
  };

  await db.insert(comments).values(newComment);

  return Response.json({
    message: "コメントしました",
    commentId: newComment.id,
  });
}
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  const allComments = await db
    .select()
    .from(comments)
    .where(eq(comments.questionId, id));
  return Response.json(allComments);
}
