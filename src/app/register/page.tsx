"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const res = await fetch("/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error || "登録に失敗しました");
      return;
    }
    router.push("/login");
  }

  return (
    <div className="max-w-[400px] mx-auto min-h-screen flex flex-col justify-center px-8">
      <h1 className="text-3xl font-bold text-center text-[var(--color-primary)] mb-10">
        Study SNS
      </h1>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="名前"
          className="border border-[var(--color-border)] bg-[var(--color-primary-light)] rounded-lg px-3 py-3 text-sm outline-none focus:border-[var(--color-primary)]"
        />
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
          {loading ? "登録中..." : "登録する"}
        </button>
      </form>

      <p className="mt-3 text-center text-xs text-[#666]">
        安全管理のため、ログイン日時を記録します。管理者のみが確認できます。
      </p>

      <div className="flex items-center gap-3 my-6">
        <div className="flex-1 h-px bg-[var(--color-border)]" />
        <span className="text-xs text-[#666]">または</span>
        <div className="flex-1 h-px bg-[var(--color-border)]" />
      </div>

      <p className="text-center text-sm">
        すでにアカウントをお持ちですか?{" "}
        <Link href="/login" className="text-[var(--color-primary)] font-semibold">
          ログイン
        </Link>
      </p>
    </div>
  );
}
