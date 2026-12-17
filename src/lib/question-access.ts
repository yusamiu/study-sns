import { and, eq, or } from "drizzle-orm";
import { blocks, closeFriends, follows, users } from "@/db/schema";

type QuestionAccessDb = {
  select: (...args: any[]) => any;
};

export async function isBlockedBetween(db: QuestionAccessDb, userA: string, userB: string) {
  const [relation] = await db.select({ id: blocks.id }).from(blocks).where(or(
    and(eq(blocks.blockerId, userA), eq(blocks.blockedUserId, userB)),
    and(eq(blocks.blockerId, userB), eq(blocks.blockedUserId, userA))
  ));
  return Boolean(relation);
}

export async function canViewQuestion(
  db: QuestionAccessDb,
  question: { userId: string; visibility?: string | null },
  viewerId: string | null
) {
  if (viewerId === question.userId) return true;
  if (!viewerId) return false;
  if (await isBlockedBetween(db, viewerId, question.userId)) return false;

  const [owner] = await db.select({ isPrivate: users.isPrivate }).from(users).where(eq(users.id, question.userId));
  if (!owner) return false;

  const [follow] = await db.select({ id: follows.id }).from(follows).where(and(
    eq(follows.followerId, viewerId),
    eq(follows.followingId, question.userId),
    eq(follows.status, "accepted")
  ));
  const isFollower = Boolean(follow);
  if (owner.isPrivate && !isFollower) return false;

  const visibility = question.visibility ?? "public";
  if (visibility === "public") return true;
  if (!isFollower) return false;
  if (visibility === "followers") return true;

  const [friend] = await db.select({ id: closeFriends.id }).from(closeFriends).where(and(
    eq(closeFriends.userId, question.userId),
    eq(closeFriends.friendId, viewerId)
  ));
  return Boolean(friend);
}
