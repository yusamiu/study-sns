import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export function getCloudinaryPublicId(imageUrl: string) {
  try {
    const url = new URL(imageUrl);
    if (url.hostname !== "res.cloudinary.com") return null;
    const parts = url.pathname.split("/").filter(Boolean);
    const uploadIndex = parts.indexOf("upload");
    if (uploadIndex < 0) return null;
    const versionIndex = parts.findIndex(
      (part, index) => index > uploadIndex && /^v\d+$/.test(part)
    );
    if (versionIndex < 0) return null;
    const assetParts = parts.slice(versionIndex + 1);
    if (assetParts.length === 0) return null;
    assetParts[assetParts.length - 1] = assetParts[assetParts.length - 1].replace(
      /\.[^.]+$/,
      ""
    );
    return assetParts.join("/") || null;
  } catch {
    return null;
  }
}

/** Cloudinary上の画像を削除する。対象外URLは何もしない。失敗時は例外を投げる。 */
export async function deleteCloudinaryImage(imageUrl: string | null | undefined) {
  if (!imageUrl) return;
  const publicId = getCloudinaryPublicId(imageUrl);
  if (!publicId) return;
  // 応答が返らないままリクエスト全体が止まらないよう、10秒で失敗扱いにする
  await Promise.race([
    cloudinary.uploader.destroy(publicId),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Cloudinary image deletion timed out")), 10_000)
    ),
  ]);
}

/** 複数画像を順に削除する。重複URLは1回だけ処理する。 */
export async function deleteCloudinaryImages(
  imageUrls: Array<string | null | undefined>
) {
  const uniqueUrls = [...new Set(imageUrls.filter((url): url is string => Boolean(url)))];
  for (const imageUrl of uniqueUrls) {
    await deleteCloudinaryImage(imageUrl);
  }
}
