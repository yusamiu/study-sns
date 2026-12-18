import { getCloudflareContext } from "@opennextjs/cloudflare";
import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { createSessionToken, getCurrentUserId, sessionCookie } from "@/lib/session";

export const dynamic = "force-dynamic";

/** ログイン中のユーザーが、現在のパスワード確認のうえでパスワードを変更する。 */
export async function POST(request: Request) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return Response.json({ error: "ログインしていません" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const currentPassword = body?.currentPassword;
  const newPassword = body?.newPassword;
  const confirmPassword = body?.confirmPassword;

  if (
    typeof currentPassword !== "string" ||
    typeof newPassword !== "string" ||
    typeof confirmPassword !== "string" ||
    !currentPassword ||
    !newPassword ||
    !confirmPassword
  ) {
    return Response.json(
      { error: "現在のパスワードと新しいパスワードを入力してください" },
      { status: 400 }
    );
  }
  if (newPassword.length < 8) {
    return Response.json(
      { error: "新しいパスワードは8文字以上で入力してください" },
      { status: 400 }
    );
  }
  if (newPassword !== confirmPassword) {
    return Response.json(
      { error: "新しいパスワードと確認用パスワードが一致しません" },
      { status: 400 }
    );
  }
  if (newPassword === currentPassword) {
    return Response.json(
      { error: "現在のパスワードとは違うパスワードを設定してください" },
      { status: 400 }
    );
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  const [user] = await db
    .select({ passwordHash: users.passwordHash, sessionVersion: users.sessionVersion })
    .from(users)
    .where(eq(users.id, userId));

  if (!user) {
    return Response.json({ error: "ユーザーが見つかりません" }, { status: 401 });
  }

  const isValid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!isValid) {
    return Response.json(
      { error: "現在のパスワードが違います" },
      { status: 401 }
    );
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  // 他端末のセッションを失効させるため session_version を進め、
  // この端末には新しいバージョンのセッションを発行し直す。
  const [updated] = await db
    .update(users)
    .set({ passwordHash, sessionVersion: sql`${users.sessionVersion} + 1` })
    .where(eq(users.id, userId))
    .returning({ sessionVersion: users.sessionVersion });

  const response = Response.json({ message: "パスワードを変更しました" });
  response.headers.set(
    "Set-Cookie",
    sessionCookie(
      await createSessionToken(userId, updated?.sessionVersion ?? user.sessionVersion + 1)
    )
  );
  return response;
}
