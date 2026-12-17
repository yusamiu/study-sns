import { eq } from "drizzle-orm";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { reports, users } from "@/db/schema";
import { getCurrentUserId } from "@/lib/session";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) return Response.json({ error: "ログインしてください" }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (body?.status !== "pending" && body?.status !== "reviewed") {
    return Response.json({ error: "状態を選び直してください" }, { status: 400 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  const [viewer] = await db.select({ isAdmin: users.isAdmin }).from(users).where(eq(users.id, userId));
  if (!viewer?.isAdmin) return Response.json({ error: "管理者のみ利用できます" }, { status: 403 });

  const { id } = await params;
  await db.update(reports).set({ status: body.status }).where(eq(reports.id, id));
  return Response.json({ message: "通報の状態を更新しました" });
}
