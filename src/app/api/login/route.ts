import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { loginEvents, users } from "@/db/schema";
import { createSessionToken, sessionCookie } from "@/lib/session";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";

export async function POST(request: Request) {
  const { email, password } = await request.json();

  if (!email || !password) {
    return Response.json(
      { error: "メールとパスワードは必須です" },
      { status: 400 }
    );
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const foundUsers = await db
    .select()
    .from(users)
    .where(eq(users.email, email));

  const user = foundUsers[0];

  if (!user) {
    return Response.json(
      { error: "メールアドレスまたはパスワードが違います" },
      { status: 401 }
    );
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);

  if (!isValid) {
    return Response.json(
      { error: "メールアドレスまたはパスワードが違います" },
      { status: 401 }
    );
  }

  await db.insert(loginEvents).values({ id: randomUUID(), userId: user.id, loggedInAt: new Date() });

  const response = Response.json({
    message: "ログイン成功",
    userId: user.id,
    name: user.name,
  });

  response.headers.set("Set-Cookie", sessionCookie(await createSessionToken(user.id, user.sessionVersion)));

  return response;
}
