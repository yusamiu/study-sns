import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { loginEvents, users } from "@/db/schema";
import { createSessionToken, sessionCookie } from "@/lib/session";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";
import {
  checkRateLimit,
  clearRateLimitEvents,
  getClientIp,
  rateLimitResponse,
  recordRateLimitEvent,
} from "@/lib/rate-limit";

// 存在しないメールでもbcrypt照合を行い、応答時間で存在を推測されないようにする
const DUMMY_PASSWORD_HASH =
  "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

export async function POST(request: Request) {
  const payload = await request.json().catch(() => null);
  const email = payload?.email;
  const password = payload?.password;

  if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
    return Response.json(
      { error: "メールとパスワードは必須です" },
      { status: 400 }
    );
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  // 総当たり対策: 同じIP＋メールで15分に10回失敗したら一時的に止める。
  // IP単位でも上限を設け、メールを変えながらの試行も抑える。
  const ip = getClientIp(request);
  const failKey = `${ip}:${email.trim().toLowerCase()}`;
  const [perAccount, perIp] = await Promise.all([
    checkRateLimit(db, "login_fail", failKey, 10, 15 * 60),
    checkRateLimit(db, "login_fail_ip", ip, 30, 15 * 60),
  ]);
  if (!perAccount.allowed || !perIp.allowed) {
    return rateLimitResponse(15 * 60, "ログイン試行が多すぎます。15分ほど待ってから試してください");
  }

  const foundUsers = await db
    .select()
    .from(users)
    .where(eq(users.email, email));

  const user = foundUsers[0];

  const isValid = await bcrypt.compare(
    password,
    user ? user.passwordHash : DUMMY_PASSWORD_HASH
  );

  if (!user || !isValid) {
    await recordRateLimitEvent(db, "login_fail", failKey);
    await recordRateLimitEvent(db, "login_fail_ip", ip);
    return Response.json(
      { error: "メールアドレスまたはパスワードが違います" },
      { status: 401 }
    );
  }

  await clearRateLimitEvents(db, "login_fail", failKey);

  await db.insert(loginEvents).values({ id: randomUUID(), userId: user.id, loggedInAt: new Date() });

  const response = Response.json({
    message: "ログイン成功",
    userId: user.id,
    name: user.name,
  });

  response.headers.set("Set-Cookie", sessionCookie(await createSessionToken(user.id, user.sessionVersion)));

  return response;
}
