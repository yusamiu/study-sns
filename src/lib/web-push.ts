import { eq } from "drizzle-orm";
import type { getDb } from "@/db";
import { pushSubscriptions } from "@/db/schema";

/**
 * Web Push（スマホのホーム/ロック画面への通知）の送信。
 *
 * 有効化には環境変数 VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY / VAPID_SUBJECT が必要。
 * 未設定の間は isPushConfigured() が false になり、プッシュ関連UIは表示されず、
 * アプリ内通知だけが動く（パスワード再設定と同じゲート方式）。
 *
 * 暗号化は RFC 8291（aes128gcm）、認証は RFC 8292（VAPID）を
 * Cloudflare Workers の WebCrypto で実装している。
 */

type Db = ReturnType<typeof getDb>;

export type PushPayload = {
  title: string;
  body: string;
  url: string;
};

export type PushSubscriptionKeys = {
  endpoint: string;
  p256dh: string;
  auth: string;
};

export function isPushConfigured() {
  return Boolean(
    process.env.VAPID_PUBLIC_KEY &&
      process.env.VAPID_PRIVATE_KEY &&
      process.env.VAPID_SUBJECT
  );
}

export function getVapidPublicKey() {
  return process.env.VAPID_PUBLIC_KEY ?? null;
}

// ---------- base64url ----------

export function base64UrlEncode(data: ArrayBuffer | Uint8Array): string {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function base64UrlDecode(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

// ---------- RFC 8291 暗号化 ----------

async function hkdfExpand(
  prk: ArrayBuffer,
  info: Uint8Array,
  length: number
): Promise<Uint8Array> {
  // WebCrypto の HKDF は Extract+Expand のため、Expand は HMAC で直接実装する。
  const hmacKey = await crypto.subtle.importKey(
    "raw",
    prk,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const blocks: Uint8Array[] = [];
  let previous = new Uint8Array(0);
  let produced = 0;
  for (let counter = 1; produced < length; counter++) {
    const data = new Uint8Array(previous.length + info.length + 1);
    data.set(previous, 0);
    data.set(info, previous.length);
    data[data.length - 1] = counter;
    previous = new Uint8Array(await crypto.subtle.sign("HMAC", hmacKey, data));
    blocks.push(previous);
    produced += previous.length;
  }
  const result = new Uint8Array(length);
  let offset = 0;
  for (const block of blocks) {
    result.set(block.subarray(0, length - offset), offset);
    offset += block.length;
    if (offset >= length) break;
  }
  return result;
}

async function hkdfExtract(salt: Uint8Array, ikm: Uint8Array): Promise<ArrayBuffer> {
  const key = await crypto.subtle.importKey(
    "raw",
    salt as BufferSource,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return crypto.subtle.sign("HMAC", key, ikm as BufferSource);
}

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const result = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

/**
 * RFC 8291 の aes128gcm でペイロードを暗号化する。
 * salt と送信者鍵ペアはテスト用に差し替え可能。
 */
export async function encryptPushPayload(
  subscription: { p256dh: string; auth: string },
  plaintext: Uint8Array,
  options?: { salt?: Uint8Array; senderKeyPair?: CryptoKeyPair }
): Promise<Uint8Array> {
  const uaPublic = base64UrlDecode(subscription.p256dh);
  const authSecret = base64UrlDecode(subscription.auth);
  const salt = options?.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const senderKeyPair =
    options?.senderKeyPair ??
    (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, [
      "deriveBits",
    ]));
  const senderPublic = new Uint8Array(
    await crypto.subtle.exportKey("raw", senderKeyPair.publicKey)
  );

  const uaPublicKey = await crypto.subtle.importKey(
    "raw",
    uaPublic as BufferSource,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    []
  );
  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: "ECDH", public: uaPublicKey },
      senderKeyPair.privateKey,
      256
    )
  );

  const encoder = new TextEncoder();
  const prkKey = await hkdfExtract(authSecret, ecdhSecret);
  const keyInfo = concatBytes(
    encoder.encode("WebPush: info"),
    new Uint8Array([0]),
    uaPublic,
    senderPublic
  );
  const ikm = await hkdfExpand(prkKey, keyInfo, 32);
  const prk = await hkdfExtract(salt, ikm);
  const cek = await hkdfExpand(
    prk,
    concatBytes(encoder.encode("Content-Encoding: aes128gcm"), new Uint8Array([0])),
    16
  );
  const nonce = await hkdfExpand(
    prk,
    concatBytes(encoder.encode("Content-Encoding: nonce"), new Uint8Array([0])),
    12
  );

  const aesKey = await crypto.subtle.importKey("raw", cek as BufferSource, "AES-GCM", false, [
    "encrypt",
  ]);
  // 最終レコードの区切りとして 0x02 を付ける（RFC 8188）
  const padded = concatBytes(plaintext, new Uint8Array([2]));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: nonce as BufferSource },
      aesKey,
      padded as BufferSource
    )
  );

  const recordSize = new Uint8Array(4);
  new DataView(recordSize.buffer).setUint32(0, 4096);
  return concatBytes(salt, recordSize, new Uint8Array([senderPublic.length]), senderPublic, ciphertext);
}

// ---------- VAPID (RFC 8292) ----------

async function createVapidJwt(endpoint: string): Promise<string> {
  const publicKey = process.env.VAPID_PUBLIC_KEY!;
  const privateKey = process.env.VAPID_PRIVATE_KEY!;
  const subject = process.env.VAPID_SUBJECT!;

  const publicBytes = base64UrlDecode(publicKey);
  if (publicBytes.length !== 65 || publicBytes[0] !== 4) {
    throw new Error("VAPID_PUBLIC_KEY is not an uncompressed P-256 point");
  }
  const jwk: JsonWebKey = {
    kty: "EC",
    crv: "P-256",
    x: base64UrlEncode(publicBytes.subarray(1, 33)),
    y: base64UrlEncode(publicBytes.subarray(33, 65)),
    d: privateKey,
  };
  const signingKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );

  const audience = new URL(endpoint).origin;
  const header = base64UrlEncode(new TextEncoder().encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const payload = base64UrlEncode(
    new TextEncoder().encode(
      JSON.stringify({
        aud: audience,
        exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60,
        sub: subject,
      })
    )
  );
  const signingInput = `${header}.${payload}`;
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    signingKey,
    new TextEncoder().encode(signingInput)
  );
  return `${signingInput}.${base64UrlEncode(signature)}`;
}

// ---------- 送信 ----------

/** 1つの購読先へ送信し、HTTPステータスを返す。 */
export async function sendWebPush(
  subscription: PushSubscriptionKeys,
  payload: PushPayload
): Promise<number> {
  const body = await encryptPushPayload(
    subscription,
    new TextEncoder().encode(JSON.stringify(payload))
  );
  const jwt = await createVapidJwt(subscription.endpoint);
  const response = await fetch(subscription.endpoint, {
    method: "POST",
    headers: {
      Authorization: `vapid t=${jwt}, k=${process.env.VAPID_PUBLIC_KEY}`,
      TTL: "86400",
      Urgency: "normal",
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
    },
    body: body as BufferSource,
  });
  return response.status;
}

/**
 * 受信者の全端末へプッシュを送る。
 * 未設定時は何もしない。失敗しても例外を投げず、
 * 期限切れ（404/410）の購読は削除する。
 */
export async function sendPushToUser(db: Db, userId: string, payload: PushPayload) {
  if (!isPushConfigured()) return;
  try {
    const subscriptions = await db
      .select()
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.userId, userId));
    await Promise.allSettled(
      subscriptions.map(async (subscription) => {
        const status = await sendWebPush(subscription, payload);
        if (status === 404 || status === 410) {
          await db
            .delete(pushSubscriptions)
            .where(eq(pushSubscriptions.endpoint, subscription.endpoint));
        }
      })
    );
  } catch {
    // プッシュ送信の失敗でアプリ内通知を失敗させない
  }
}
