import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";

export async function POST(request: Request) {
  const { name, email, password } = await request.json();

  if (!name || !email || !password) {
    return Response.json(
      { error: "名前・メール・パスワードは全て必須です" },
      { status: 400 }
    );
  }

  if (typeof password !== "string" || password.length < 8) {
    return Response.json(
      { error: "パスワードは8文字以上で入力してください" },
      { status: 400 }
    );
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  // 名前の重複チェック
  const existingByName = await db.select().from(users).where(eq(users.name, name));
  if (existingByName.length > 0) {
    return Response.json(
      { error: "この名前は既に使われています。別の名前を試してください" },
      { status: 409 }
    );
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const newUser = {
    id: randomUUID(),
    name,
    email,
    passwordHash,
    createdAt: new Date(),
  };

  await db.insert(users).values(newUser);

  return Response.json({
    message: "登録成功！",
    userId: newUser.id,
  });
}