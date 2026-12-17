import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { follows } from "@/db/schema";
import { and, eq } from "drizzle-orm";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: followId } = await params; // 申請(followsテーブルのid)
  const myUserId = await getCurrentUserId();
  if (!myUserId) {
    return Response.json({ error: "ログインしてください" }, { status: 401 });
  }

  const { action } = await request.json(); // "accept" または "reject"

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  // この申請が本当に自分宛てかを確認(なりすまし防止)
  const target = await db.select().from(follows).where(eq(follows.id, followId));
  if (target.length === 0 || target[0].followingId !== myUserId) {
    return Response.json({ error: "この申請は操作できません" }, { status: 403 });
  }

  if (action === "accept") {
    await db.update(follows).set({ status: "accepted" }).where(eq(follows.id, followId));
    return Response.json({ message: "承認しました" });
  } else if (action === "reject") {
    await db.delete(follows).where(eq(follows.id, followId));
    return Response.json({ message: "却下しました" });
  }

  return Response.json({ error: "不正な操作です" }, { status: 400 });
}