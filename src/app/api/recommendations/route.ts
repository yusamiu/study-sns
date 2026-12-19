import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { blocks, follows, likes, questions, users } from "@/db/schema";
import { canViewQuestion } from "@/lib/question-access";
import { count, desc, eq, ne, or } from "drizzle-orm";

// 検索画面の初期表示とPC右カラム用: おすすめユーザー＋人気の質問。
// 人気（閲覧数>0）が無いときは新着の質問を別枠で返し、UI側で見出しを切り替える。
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
    .select({ id: users.id, name: users.name, avatarUrl: users.avatarUrl, bio: users.bio, isPrivate: users.isPrivate })
    .from(users)
    .where(ne(users.id, myUserId))
    .limit(50);
  const suggestedUsers = [];
  for (const user of candidates) {
    // 自分自身はクエリでも除外しているが、二重に弾く
    if (user.id === myUserId || blockedIds.has(user.id) || followingIds.has(user.id)) continue;
    const [followerCount] = await db.select({ count: count() }).from(follows)
      .where(eq(follows.followingId, user.id));
    // 推薦理由: その人がよく質問している科目
    const userQuestions = await db
      .select({ subject: questions.subject })
      .from(questions)
      .where(eq(questions.userId, user.id))
      .limit(20);
    const subjectCounts = new Map<string, number>();
    for (const q of userQuestions) {
      if (q.subject) subjectCounts.set(q.subject, (subjectCounts.get(q.subject) ?? 0) + 1);
    }
    const topSubject = [...subjectCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    suggestedUsers.push({
      ...user,
      followerCount: followerCount.count,
      reason: topSubject ? `${topSubject}の質問をよく投稿しています` : null,
    });
    if (suggestedUsers.length >= 5) break;
  }

  const questionCandidates = await db
    .select({
      id: questions.id, title: questions.title, subject: questions.subject,
      userId: questions.userId, visibility: questions.visibility,
      viewCount: questions.viewCount, createdAt: questions.createdAt,
      acceptedCommentId: questions.acceptedCommentId,
    })
    .from(questions)
    .orderBy(desc(questions.viewCount), desc(questions.createdAt))
    .limit(30);
  const popularQuestions = [];
  const recentQuestions = [];
  for (const q of questionCandidates) {
    if (blockedIds.has(q.userId)) continue;
    if (!(await canViewQuestion(db, q, myUserId))) continue;
    const [likeCount] = await db.select({ count: count() }).from(likes).where(eq(likes.questionId, q.id));
    const [author] = await db.select({ name: users.name }).from(users).where(eq(users.id, q.userId));
    const item = {
      id: q.id, title: q.title, subject: q.subject, viewCount: q.viewCount,
      likeCount: likeCount.count, authorName: author?.name ?? "不明なユーザー",
      createdAt: q.createdAt, acceptedCommentId: q.acceptedCommentId,
    };
    if (q.viewCount > 0 && popularQuestions.length < 5) popularQuestions.push(item);
    if (recentQuestions.length < 5) recentQuestions.push(item);
    if (popularQuestions.length >= 5 && recentQuestions.length >= 5) break;
  }
  // 新着は作成日時の新しい順に並べ直す
  recentQuestions.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return Response.json({ suggestedUsers, popularQuestions, recentQuestions });
}
