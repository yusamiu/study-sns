import { randomUUID } from "crypto";
import { and, eq } from "drizzle-orm";
import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { bookmarks, questions } from "@/db/schema";
import { canViewQuestion } from "@/lib/question-access";

async function getVisibleQuestion(questionId: string, viewerId: string) {
  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  const [question] = await db.select().from(questions).where(eq(questions.id, questionId));
  if (!question || !(await canViewQuestion(db, question, viewerId))) return null;
  return { db, question };
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) return Response.json({ error: "ログインしてください" }, { status: 401 });
  const { id: questionId } = await params;
  const data = await getVisibleQuestion(questionId, userId);
  if (!data) return Response.json({ error: "質問が見つからないか、閲覧できません" }, { status: 404 });
  const [saved] = await data.db.select({ id: bookmarks.id }).from(bookmarks).where(and(
    eq(bookmarks.userId, userId),
    eq(bookmarks.questionId, questionId)
  ));
  return Response.json({ bookmarkedByMe: Boolean(saved) });
}

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) return Response.json({ error: "ログインしてください" }, { status: 401 });
  const { id: questionId } = await params;
  const data = await getVisibleQuestion(questionId, userId);
  if (!data) return Response.json({ error: "質問が見つからないか、閲覧できません" }, { status: 404 });
  const [saved] = await data.db.select({ id: bookmarks.id }).from(bookmarks).where(and(
    eq(bookmarks.userId, userId),
    eq(bookmarks.questionId, questionId)
  ));
  if (!saved) {
    await data.db.insert(bookmarks).values({ id: randomUUID(), userId, questionId, createdAt: new Date() });
  }
  return Response.json({ bookmarkedByMe: true });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) return Response.json({ error: "ログインしてください" }, { status: 401 });
  const { id: questionId } = await params;
  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  await db.delete(bookmarks).where(and(eq(bookmarks.userId, userId), eq(bookmarks.questionId, questionId)));
  return Response.json({ bookmarkedByMe: false });
}
