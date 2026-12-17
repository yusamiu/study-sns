"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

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

  return (
    <div className="max-w-[400px] mx-auto min-h-screen flex flex-col justify-center px-8">
      <h1 className="text-3xl font-bold text-center text-[var(--color-primary)] mb-10">
        Stuns
      </h1>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="メールアドレス"
          className="border border-[var(--color-border)] bg-[var(--color-primary-light)] rounded-lg px-3 py-3 text-sm outline-none focus:border-[var(--color-primary)]"
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="パスワード"
          className="border border-[var(--color-border)] bg-[var(--color-primary-light)] rounded-lg px-3 py-3 text-sm outline-none focus:border-[var(--color-primary)]"
        />

        {error && <p className="text-red-500 text-sm text-center">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="bg-[var(--color-primary)] text-white rounded-lg py-3 text-sm font-semibold mt-2 disabled:opacity-60"
        >
          {loading ? "ログイン中..." : "ログイン"}
        </button>
      </form>

      <div className="flex items-center gap-3 my-6">
        <div className="flex-1 h-px bg-[var(--color-border)]" />
        <span className="text-xs text-[#666]">または</span>
        <div className="flex-1 h-px bg-[var(--color-border)]" />
      </div>

      <p className="text-center text-sm">
        アカウントをお持ちでないですか?{" "}
        <Link href="/register" className="text-[var(--color-primary)] font-semibold">
          新規登録
        </Link>
      </p>
    </div>
  );
}
