import { clearSessionCookie } from "@/lib/session";

export async function POST() {
  const response = Response.json({ message: "ログアウトしました" });

  response.headers.set(
    "Set-Cookie",
    clearSessionCookie()
  );

  return response;
}
