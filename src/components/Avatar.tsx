/**
 * アバター表示の共通部品。
 *
 * 画像を flex 子要素として w-full/h-full に任せると、元画像の縦横比や
 * flex の最小サイズに引っ張られて楕円に見えることがあるため、
 * 器を aspect-square の正円に固定し、画像は絶対配置で器いっぱいに
 * object-cover する。サイズは className（例: "h-9 w-9"）で指定する。
 */
export default function Avatar({
  src,
  name,
  className = "h-8 w-8",
  textClassName = "text-sm",
}: {
  src: string | null | undefined;
  name: string;
  className?: string;
  textClassName?: string;
}) {
  return (
    <span
      className={`relative block aspect-square shrink-0 overflow-hidden rounded-full bg-[var(--color-primary-light)] ring-1 ring-black/15 ${className}`}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          className="absolute inset-0 block h-full w-full rounded-full object-cover"
        />
      ) : (
        <span
          className={`absolute inset-0 flex items-center justify-center font-bold text-[var(--color-primary)] ${textClassName}`}
        >
          {name ? [...name][0] : "?"}
        </span>
      )}
    </span>
  );
}
