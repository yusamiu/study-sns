import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { users } from "@/db/schema";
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

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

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