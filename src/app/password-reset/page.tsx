"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

export default function PasswordResetPage() {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/password-reset/status")
      .then((res) => res.json())
      .then((data) => setAvailable(Boolean(data.available)))
      .catch(() => setAvailable(false));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const res = await fetch("/api/password-reset/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "送信に失敗しました。もう一度お試しください");
        return;
      }
      setMessage(data.message);
    } catch {
      setError("送信に失敗しました。もう一度お試しください");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-[400px] mx-auto min-h-screen flex flex-col justify-center px-8">
      <h1 className="text-3xl font-bold text-center text-[var(--color-primary)] mb-2">
        StuNs
      </h1>
      <p className="mb-8 text-center text-sm text-[var(--color-text-secondary)]">パスワード再設定</p>

      {available === null ? (
        <p className="text-center text-sm text-[var(--color-text-secondary)]">読み込み中...</p>
      ) : !available ? (
        <p role="alert" className="text-center text-sm leading-6 text-[#3a3a3a]">
          パスワード再設定は現在利用できません。
          <br />
          パスワードを覚えている場合は、ログイン後の設定画面から変更できます。
        </p>
      ) : message ? (
        <p role="status" className="text-center text-sm leading-6 text-[#3a3a3a]">
          {message}
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <p className="text-sm leading-6 text-[#3a3a3a]">
            登録したメールアドレスを入力してください。パスワード再設定用のリンクを送信します。
          </p>
          <div>
            <label htmlFor="reset-email" className="mb-1 block text-sm font-semibold text-[#3a3a3a]">
              メールアドレス
            </label>
            <input
              id="reset-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
              placeholder="例: you@example.com"
              className="w-full border border-[var(--color-border)] bg-[var(--color-primary-light)] rounded-lg px-3 py-3 text-sm outline-none focus:border-[var(--color-primary)]"
            />
          </div>
          {error && <p role="alert" className="text-red-500 text-sm text-center">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="bg-[var(--color-primary)] text-white rounded-lg py-3 text-sm font-semibold mt-2 disabled:opacity-60"
          >
            {loading ? "送信中..." : "再設定リンクを送信"}
          </button>
        </form>
      )}

      <p className="mt-8 text-center text-sm">
        <Link href="/login" className="text-[var(--color-primary)] font-semibold">
          ログインに戻る
        </Link>
      </p>
    </div>
  );
}
