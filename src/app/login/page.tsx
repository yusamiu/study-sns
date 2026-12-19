"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import PasswordInput from "@/components/PasswordInput";
import { useRedirectIfAuthenticated } from "@/hooks/useRedirectIfAuthenticated";

export default function LoginPage() {
  const { checking } = useRedirectIfAuthenticated();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const [resetAvailable, setResetAvailable] = useState(false);

  useEffect(() => {
    fetch("/api/password-reset/status")
      .then((res) => res.json())
      .then((data) => setResetAvailable(Boolean(data.available)))
      .catch(() => setResetAvailable(false));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error || "ログインに失敗しました");
      return;
    }
    router.push("/");
  }

  if (checking) {
    return <p className="mt-10 text-center text-[var(--color-text-secondary)]">読み込み中...</p>;
  }

  return (
    <div className="max-w-[400px] mx-auto min-h-screen flex flex-col justify-center px-8">
      <h1 className="text-3xl font-bold text-center text-[var(--color-primary)] mb-2">
        StuNs
      </h1>
      <p className="mb-8 text-center text-sm text-[var(--color-text-secondary)]">学習SNSにログイン</p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label htmlFor="login-email" className="mb-1 block text-sm font-semibold text-[#3a3a3a]">
            メールアドレス
          </label>
          <input
            id="login-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
            placeholder="例: you@example.com"
            className="w-full border border-[var(--color-border)] bg-[var(--color-primary-light)] rounded-lg px-3 py-3 text-sm outline-none focus:border-[var(--color-primary)]"
          />
        </div>
        <PasswordInput
          id="login-password"
          label="パスワード"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
        />

        {error && <p role="alert" className="text-red-500 text-sm text-center">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="bg-[var(--color-primary)] text-white rounded-lg py-3 text-sm font-semibold mt-2 disabled:opacity-60"
        >
          {loading ? "ログイン中..." : "ログイン"}
        </button>
      </form>

      {resetAvailable && (
        <p className="mt-4 text-center text-sm">
          <Link href="/password-reset" className="text-[var(--color-primary)] font-semibold">
            パスワードをお忘れですか？
          </Link>
        </p>
      )}

      <div className="flex items-center gap-3 my-6">
        <div className="flex-1 h-px bg-[var(--color-border)]" />
        <span className="text-xs text-[var(--color-text-secondary)]">または</span>
        <div className="flex-1 h-px bg-[var(--color-border)]" />
      </div>

      <p className="text-center text-sm">
        アカウントをお持ちでないですか?{" "}
        <Link href="/register" className="text-[var(--color-primary)] font-semibold">
          新規登録
        </Link>
      </p>
      <p className="mt-6 text-center text-xs text-[var(--color-text-secondary)]">
        <Link href="/terms" className="underline">利用規約</Link>
        {" ・ "}
        <Link href="/privacy" className="underline">プライバシーポリシー</Link>
      </p>
    </div>
  );
}
