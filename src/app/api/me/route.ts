import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getCurrentUserId();

  if (!userId) {
    return Response.json({ error: "ログインしていません" }, { status: 401 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const foundUsers = await db
    .select()
    .from(users)
    .where(eq(users.id, userId));

  const user = foundUsers[0];

  if (!user) {
    return Response.json({ error: "ユーザーが見つかりません" }, { status: 401 });
  }

  return Response.json({
    id: user.id,
    name: user.name,
    email: user.email,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    isPrivate: user.isPrivate,
    isAdmin: user.isAdmin,
  });
}
export async function PATCH(request: Request) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return Response.json({ error: "ログインしていません" }, { status: 401 });
  }

  const { name, bio, avatarUrl, isPrivate } = await request.json();

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  await db
    .update(users)
    .set({
      ...(name !== undefined && { name }),
      ...(bio !== undefined && { bio }),
      ...(avatarUrl !== undefined && { avatarUrl }),
      ...(typeof isPrivate === "boolean" && { isPrivate }),
    })
    .where(eq(users.id, userId));

  return Response.json({ message: "更新しました" });
}
