export async function POST() {
  const response = Response.json({ message: "ログアウトしました" });

  response.headers.set(
    "Set-Cookie",
    "userId=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0"
  );

  return response;
}
