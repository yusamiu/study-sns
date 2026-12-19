import { v2 as cloudinary } from "cloudinary";
import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { checkRateLimit, recordRateLimitEvent, rateLimitResponse } from "@/lib/rate-limit";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export async function POST(request: Request) {
  // 未ログインの第三者に画像置き場を悪用されないよう、認証を必須にする
  const userId = await getCurrentUserId();
  if (!userId) {
    return Response.json({ error: "ログインしてください" }, { status: 401 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  const limit = await checkRateLimit(db, "upload", userId, 20, 60 * 60);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSeconds, "アップロードが多すぎます。しばらく待ってから試してください");
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");

  if (!(file instanceof File)) {
    return Response.json({ error: "画像がありません" }, { status: 400 });
  }
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return Response.json({ error: "JPEG・PNG・WebP・GIFの画像を選んでください" }, { status: 400 });
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return Response.json({ error: "画像は5MBまでです" }, { status: 400 });
  }

  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);

  const result = await Promise.race([
    new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream({ folder: "study-sns", resource_type: "image" }, (error, result) => {
          if (error) reject(error);
          else resolve(result);
        })
        .end(buffer);
    }),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Cloudinary upload timed out")), 15_000)
    ),
  ]);

  await recordRateLimitEvent(db, "upload", userId);

  const uploadResult = result as { secure_url: string };

  return Response.json({ url: uploadResult.secure_url });
}
