import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { blocks, users } from "@/db/schema";
import { like, ne, and, or, eq } from "drizzle-orm";

export async function GET(request: Request) {
  const myUserId = await getCurrentUserId();
  if (!myUserId) {
    return Response.json({ error: "ログインしてください" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q");
  if (!q || q.trim().length === 0) {
    return Response.json([]);
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const results = await db
    .select({
      id: users.id,
      name: users.name,
      avatarUrl: users.avatarUrl,
    })
    .from(users)
    .where(and(like(users.name, `%${q}%`), ne(users.id, myUserId)))
    .limit(20);

  const blockedRelations = await db.select({ blockerId: blocks.blockerId, blockedUserId: blocks.blockedUserId }).from(blocks).where(or(
    eq(blocks.blockerId, myUserId),
    eq(blocks.blockedUserId, myUserId)
  ));
  const blockedIds = new Set(blockedRelations.map((row) => row.blockerId === myUserId ? row.blockedUserId : row.blockerId));

  return Response.json(results.filter((user) => !blockedIds.has(user.id)));
}
