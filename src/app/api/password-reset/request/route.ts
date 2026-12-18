import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, desc, eq, gte, isNull, lt } from "drizzle-orm";
import { randomUUID } from "crypto";
import { getDb } from "@/db";
import { passwordResetTokens, users } from "@/db/schema";
import {
  generatePasswordResetToken,
  hashPasswordResetToken,
  PASSWORD_RESET_MAX_PER_HOUR,
  PASSWORD_RESET_MIN_INTERVAL_MS,
  PASSWORD_RESET_TOKEN_TTL_MS,
} from "@/lib/password-reset";
import {
  isPasswordResetEmailConfigured,
  sendPasswordResetEmail,
} from "@/lib/password-reset-email";

export const dynamic = "force-dynamic";

const GENERIC_MESSAGE =
  "入力されたメールアドレス宛に、パスワード再設定の案内を送信しました。メールが届かない場合は、迷惑メールフォルダも確認してください。";

/**
 * パスワード再設定メールの送信受付。
 * アカウントの有無が分からないよう、存在しないメールでも
 * 同じ文面・同じステータスで返す。レート制限に当たった場合も同じ。
 * メール送信基盤が未設定の間だけ、全体として利用不可を返す。
 */
export async function POST(request: Request) {
  if (!isPasswordResetEmailConfigured()) {
    return Response.json(
      { error: "パスワード再設定は現在利用できません" },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  if (!email) {
    return Response.json(
      { error: "メールアドレスを入力してください" },
      { status: 400 }
    );
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const [user] = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(eq(users.email, email));

  // 存在しないメールでも成功風に返す（アカウント列挙対策）。
  if (!user) {
    return Response.json({ message: GENERIC_MESSAGE });
  }

  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

  // 古いトークンの掃除（レート制限の集計を正確にするため直近分は残す）。
  await db
    .delete(passwordResetTokens)
    .where(
      and(
        eq(passwordResetTokens.userId, user.id),
        lt(passwordResetTokens.createdAt, new Date(now.getTime() - 24 * 60 * 60 * 1000))
      )
    );

  const recentTokens = await db
    .select({ createdAt: passwordResetTokens.createdAt })
    .from(passwordResetTokens)
    .where(
      and(
        eq(passwordResetTokens.userId, user.id),
        gte(passwordResetTokens.createdAt, oneHourAgo)
      )
    )
    .orderBy(desc(passwordResetTokens.createdAt));

  const lastIssuedAt = recentTokens[0]?.createdAt;
  const tooSoon =
    lastIssuedAt !== undefined &&
    now.getTime() - lastIssuedAt.getTime() < PASSWORD_RESET_MIN_INTERVAL_MS;
  if (tooSoon || recentTokens.length >= PASSWORD_RESET_MAX_PER_HOUR) {
    // レート制限中も同じ文面で返す。既に送ったリンクは有効なまま。
    return Response.json({ message: GENERIC_MESSAGE });
  }

  // 再発行時は既存の未使用トークンを無効化する。
  await db
    .update(passwordResetTokens)
    .set({ usedAt: now })
    .where(
      and(
        eq(passwordResetTokens.userId, user.id),
        isNull(passwordResetTokens.usedAt)
      )
    );

  const token = generatePasswordResetToken();
  const tokenId = randomUUID();
  await db.insert(passwordResetTokens).values({
    id: tokenId,
    userId: user.id,
    tokenHash: await hashPasswordResetToken(token),
    expiresAt: new Date(now.getTime() + PASSWORD_RESET_TOKEN_TTL_MS),
    createdAt: now,
  });

  const resetUrl = `${new URL(request.url).origin}/password-reset/confirm?token=${encodeURIComponent(token)}`;
  try {
    await sendPasswordResetEmail(user.email, resetUrl);
  } catch {
    // 送信できなかったトークンは削除して、すぐ再試行できるようにする。
    // アカウント有無の手がかりにならないよう、レスポンスは通常時と同じにする
    // （失敗時だけエラーを返すと、登録済みメールかどうかが分かってしまうため）。
    await db
      .delete(passwordResetTokens)
      .where(eq(passwordResetTokens.id, tokenId));
    return Response.json({ message: GENERIC_MESSAGE });
  }

  return Response.json({ message: GENERIC_MESSAGE });
}
