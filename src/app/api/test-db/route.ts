import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { createSessionToken, sessionCookie } from "@/lib/session";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";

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

  const response = Response.json({
    message: "ログイン成功",
    userId: user.id,
    name: user.name,
  });

  response.headers.set("Set-Cookie", sessionCookie(await createSessionToken(user.id)));

  return response;
}
