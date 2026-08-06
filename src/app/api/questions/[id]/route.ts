import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { questions, comments } from "@/db/schema";
import { eq, asc } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const foundQuestions = await db
    .select()
    .from(questions)
    .where(eq(questions.id, id));

  const question = foundQuestions[0];

  if (!question) {
    return Response.json({ error: "質問が見つかりません" }, { status: 404 });
  }

  const questionComments = await db
    .select()
    .from(comments)
    .where(eq(comments.questionId, id))
    .orderBy(asc(comments.createdAt));

  return Response.json({
    question,
    comments: questionComments,
  });
}
