import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { blocks, follows, likes, questions, users } from "@/db/schema";
import { canViewQuestion } from "@/lib/question-access";
import { count, desc, eq, ne, or } from "drizzle-orm";

// 検索画面の初期表示とPC右カラム用: おすすめユーザー＋人気の質問。
export async function GET() {
  const myUserId = await getCurrentUserId();
  if (!myUserId) {
    return Response.json({ error: "ログインしてください" }, { status: 401 });
  }
  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const blockedRelations = await db.select({ blockerId: blocks.blockerId, blockedUserId: blocks.blockedUserId }).from(blocks).where(or(
    eq(blocks.blockerId, myUserId),
    eq(blocks.blockedUserId, myUserId)
  ));
  const blockedIds = new Set(blockedRelations.map((r) => r.blockerId === myUserId ? r.blockedUserId : r.blockerId));
  const myFollows = await db.select({ followingId: follows.followingId }).from(follows).where(eq(follows.followerId, myUserId));
  const followingIds = new Set(myFollows.map((f) => f.followingId));

  const candidates = await db
    .select({ id: users.id, name: users.name, avatarUrl: users.avatarUrl, bio: users.bio })
    .from(users)
    .where(ne(users.id, myUserId))
    .limit(50);
  const suggestedUsers = [];
  for (const user of candidates) {
    if (blockedIds.has(user.id) || followingIds.has(user.id)) continue;
    const [followerCount] = await db.select({ count: count() }).from(follows)
      .where(eq(follows.followingId, user.id));
    suggestedUsers.push({ ...user, followerCount: followerCount.count });
    if (suggestedUsers.length >= 5) break;
  }

  const popularCandidates = await db
    .select({
      id: questions.id, title: questions.title, subject: questions.subject,
      userId: questions.userId, visibility: questions.visibility,
      viewCount: questions.viewCount, createdAt: questions.createdAt,
    })
    .from(questions)
    .orderBy(desc(questions.viewCount), desc(questions.createdAt))
    .limit(30);
  const popularQuestions = [];
  for (const q of popularCandidates) {
    if (blockedIds.has(q.userId)) continue;
    if (!(await canViewQuestion(db, q, myUserId))) continue;
    const [likeCount] = await db.select({ count: count() }).from(likes).where(eq(likes.questionId, q.id));
    const [author] = await db.select({ name: users.name }).from(users).where(eq(users.id, q.userId));
    popularQuestions.push({
      id: q.id, title: q.title, subject: q.subject, viewCount: q.viewCount,
      likeCount: likeCount.count, authorName: author?.name ?? "不明なユーザー", createdAt: q.createdAt,
    });
    if (popularQuestions.length >= 5) break;
  }

  return Response.json({ suggestedUsers, popularQuestions });
}
