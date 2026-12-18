import { getCloudflareContext } from "@opennextjs/cloudflare";
import bcrypt from "bcryptjs";
import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { passwordResetTokens, users } from "@/db/schema";
import { hashPasswordResetToken } from "@/lib/password-reset";

export const dynamic = "force-dynamic";

const INVALID_TOKEN_MESSAGE =
  "このリンクは無効か、有効期限が切れています。もう一度パスワード再設定を申請してください";

/**
 * 再設定トークンと新しいパスワードを受け取り、パスワードを更新する。
 * トークンは1回限り・有効期限1時間。成功時は session_version を進めて
 * 既存セッションをすべて失効させる。
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const token = body?.token;
  const newPassword = body?.newPassword;
  const confirmPassword = body?.confirmPassword;

  if (typeof token !== "string" || !token) {
    return Response.json({ error: INVALID_TOKEN_MESSAGE }, { status: 400 });
  }
  if (
    typeof newPassword !== "string" ||
    typeof confirmPassword !== "string" ||
    !newPassword ||
    !confirmPassword
  ) {
    return Response.json(
      { error: "新しいパスワードを入力してください" },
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

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const [record] = await db
    .select()
    .from(passwordResetTokens)
    .where(eq(passwordResetTokens.tokenHash, await hashPasswordResetToken(token)));

  const now = new Date();
  if (!record || record.usedAt || record.expiresAt.getTime() <= now.getTime()) {
    return Response.json({ error: INVALID_TOKEN_MESSAGE }, { status: 400 });
  }

  // トークンを先に使用済みにして、二重使用を防ぐ。
  const claimed = await db
    .update(passwordResetTokens)
    .set({ usedAt: now })
    .where(
      and(
        eq(passwordResetTokens.id, record.id),
        isNull(passwordResetTokens.usedAt)
      )
    )
    .returning({ id: passwordResetTokens.id });
  if (claimed.length === 0) {
    return Response.json({ error: INVALID_TOKEN_MESSAGE }, { status: 400 });
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await db
    .update(users)
    .set({ passwordHash, sessionVersion: sql`${users.sessionVersion} + 1` })
    .where(eq(users.id, record.userId));

  // 他の未使用トークンも無効化する。
  await db
    .update(passwordResetTokens)
    .set({ usedAt: now })
    .where(
      and(
        eq(passwordResetTokens.userId, record.userId),
        isNull(passwordResetTokens.usedAt)
      )
    );

  return Response.json({
    message: "パスワードを再設定しました。新しいパスワードでログインしてください",
  });
}
