import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { questions } from "@/db/schema";
import { randomUUID } from "crypto";
import { cookies } from "next/headers";
import { desc, eq } from "drizzle-orm";

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const userId = cookieStore.get("userId")?.value;

  if (!userId) {
    return Response.json({ error: "ログインしてください" }, { status: 401 });
  }

  const { title, body, subject, imageUrl } = await request.json();

  if (!title || !body) {
    return Response.json(
      { error: "タイトルと本文は必須です" },
      { status: 400 }
    );
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const newQuestion = {
    id: randomUUID(),
    userId,
    title,
    body,
    subject: subject || null,
    imageUrl: imageUrl || null,
    createdAt: new Date(),
  };

  await db.insert(questions).values(newQuestion);

  return Response.json({
    message: "投稿しました",
    questionId: newQuestion.id,
  });
}

export async function GET(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId");

  const allQuestions = userId
    ? await db
        .select()
        .from(questions)
        .where(eq(questions.userId, userId))
        .orderBy(desc(questions.createdAt))
    : await db
        .select()
        .from(questions)
        .orderBy(desc(questions.createdAt));

  return Response.json(allQuestions);
}