const encoder = new TextEncoder();

export const PASSWORD_RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1時間
/** 同一ユーザーへの再送間隔 */
export const PASSWORD_RESET_MIN_INTERVAL_MS = 60 * 1000;
/** 同一ユーザーへの1時間あたりの発行上限 */
export const PASSWORD_RESET_MAX_PER_HOUR = 3;

function toBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

/** メールに載せるトークン本体（256bit乱数）。DBには保存しない。 */
export function generatePasswordResetToken() {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
}

/** DBに保存するトークンのSHA-256ハッシュ（hex）。 */
export async function hashPasswordResetToken(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(token));
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
