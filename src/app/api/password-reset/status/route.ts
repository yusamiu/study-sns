import { isPasswordResetEmailConfigured } from "@/lib/password-reset-email";

export const dynamic = "force-dynamic";

/** メール送信が有効化されているか。ログイン画面の導線出し分けに使う。 */
export async function GET() {
  return Response.json({ available: isPasswordResetEmailConfigured() });
}
