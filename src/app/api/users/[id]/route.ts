import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { blocks, users } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getCurrentUserId } from "@/lib/session";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const viewerId = await getCurrentUserId();
  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  if (viewerId && viewerId !== id) {
    const [blockedByTarget] = await db.select({ id: blocks.id }).from(blocks).where(and(
      eq(blocks.blockerId, id),
      eq(blocks.blockedUserId, viewerId)
    ));
    if (blockedByTarget) return Response.json({ error: "このプロフィールは表示できません" }, { status: 404 });
  }

  const result = await db
    .select({
      id: users.id,
      name: users.name,
      bio: users.bio,
      avatarUrl: users.avatarUrl,
      isPrivate: users.isPrivate,
      isAdmin: users.isAdmin,
    })
    .from(users)
    .where(eq(users.id, id));

  if (result.length === 0) {
    return Response.json({ error: "ユーザーが見つかりません" }, { status: 404 });
  }

  return Response.json(result[0]);
}
