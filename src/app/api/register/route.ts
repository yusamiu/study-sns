import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
  recordRateLimitEvent,
} from "@/lib/rate-limit";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const payload = await request.json().catch(() => null);
  const name = payload?.name;
  const email = payload?.email;
  const password = payload?.password;

  if (typeof name !== "string" || typeof email !== "string" || !name.trim() || !email.trim() || !password) {
    return Response.json(
      { error: "名前・メール・パスワードは全て必須です" },
      { status: 400 }
    );
  }

  if (!EMAIL_PATTERN.test(email.trim()) || email.trim().length > 254) {
    return Response.json(
      { error: "メールアドレスの形式を確認してください" },
      { status: 400 }
    );
  }
  if (name.trim().length > 50) {
    return Response.json({ error: "名前は50文字までです" }, { status: 400 });
  }

  if (typeof password !== "string" || password.length < 8) {
    return Response.json(
      { error: "パスワードは8文字以上で入力してください" },
      { status: 400 }
    );
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  // 大量アカウント作成対策: 同じIPからの登録は1時間に5回まで
  const ip = getClientIp(request);
  const limit = await checkRateLimit(db, "register", ip, 5, 60 * 60);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSeconds, "登録が多すぎます。しばらく待ってから試してください");
  }
  await recordRateLimitEvent(db, "register", ip);

  // 名前・メールの重複チェック（メール重複で500にしない）
  const existingByEmail = await db.select().from(users).where(eq(users.email, email.trim()));
  if (existingByEmail.length > 0) {
    return Response.json(
      { error: "このメールアドレスは既に登録されています" },
      { status: 409 }
    );
  }
  const existingByName = await db.select().from(users).where(eq(users.name, name.trim()));
  if (existingByName.length > 0) {
    return Response.json(
      { error: "この名前は既に使われています。別の名前を試してください" },
      { status: 409 }
    );
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const newUser = {
    id: randomUUID(),
    name: name.trim(),
    email: email.trim(),
    passwordHash,
    createdAt: new Date(),
  };

  try {
    await db.insert(users).values(newUser);
  } catch {
    // 同時登録などで一意制約に当たった場合も500にしない
    return Response.json(
      { error: "この名前またはメールアドレスは既に使われています" },
      { status: 409 }
    );
  }

  return Response.json({
    message: "登録成功！",
    userId: newUser.id,
  });
}