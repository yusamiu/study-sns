import Link from "next/link";

export const metadata = { title: "ページが見つかりません | StuNs" };

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-screen max-w-[480px] flex-col items-center justify-center bg-white px-8 text-center">
      <p className="text-3xl font-bold text-[var(--color-primary)]">StuNs</p>
      <h1 className="mt-6 text-lg font-bold text-[#3a3a3a]">ページが見つかりませんでした</h1>
      <p className="mt-2 text-sm leading-6 text-[var(--color-text-secondary)]">
        お探しのページは削除されたか、URLが間違っている可能性があります。
      </p>
      <Link
        href="/"
        className="mt-6 rounded-lg bg-[var(--color-primary)] px-6 py-3 text-sm font-semibold text-white"
      >
        ホームへ戻る
      </Link>
    </div>
  );
}
