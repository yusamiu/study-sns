/**
* パスワード再設定メールの送信（Resend REST API）。
*
* 有効化には環境変数 RESEND_API_KEY と EMAIL_FROM の両方が必要。
* EMAIL_FROM のドメインは Resend 側で認証済みでなければならない
* （未認証ドメインからは任意の利用者へ送信できない）。
* 未設定の間は isPasswordResetEmailConfigured() が false になり、
* 再設定機能全体が「現在利用できません」として扱われる。
*/

export function isPasswordResetEmailConfigured() {
return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

function resendApiBaseUrl() {
// ローカルテスト用の差し替え先。外部URLへの差し替えは許可しない。
const override = process.env.RESEND_API_BASE_URL;
if (override) {
try {
const url = new URL(override);
if (url.hostname === "localhost" || url.hostname === "127.0.0.1") {
return override.replace(/\/$/, "");
}
} catch {
// 不正な値は無視して本番APIを使う
}
}
return "https://api.resend.com";
}

export async function sendPasswordResetEmail(email: string, resetUrl: string) {
const apiKey = process.env.RESEND_API_KEY;
const from = process.env.EMAIL_FROM;
if (!apiKey ||!from) {
throw new Error("Password reset email is not configured");
}

const text = [
"StuNs のパスワード再設定を受け付けました。",
"",
"以下のリンクから、新しいパスワードを設定してください。",
resetUrl,
"",
"リンクの有効期限は1時間です。1回だけ使えます。",
"このメールに心当たりがない場合は、リンクを開かずに破棄してください。",
"パスワードが変更されることはありません。",
].join("\n");

const response = await fetch(`${resendApiBaseUrl()}/emails`, {
method: "POST",
headers: {
Authorization: `Bearer ${apiKey}`,
"Content-Type": "application/json",
},
body: JSON.stringify({
from,
to: [email],
subject: "パスワード再設定のご案内",
text,
}),
signal: AbortSignal.timeout(10_000),
});

if (!response.ok) {
throw new Error(`Resend API error: ${response.status}`);
}
}
