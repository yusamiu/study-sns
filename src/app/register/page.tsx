"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import PasswordInput from "@/components/PasswordInput";
import { useRedirectIfAuthenticated } from "@/hooks/useRedirectIfAuthenticated";

export default function RegisterPage() {
  const { checking } = useRedirectIfAuthenticated();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("パスワードは8文字以上で入力してください");
      return;
    }
    if (!agreed) {
      setError("利用規約とプライバシーポリシーへの同意が必要です");
      return;
    }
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

  if (checking) {
    return <p className="mt-10 text-center text-[var(--color-text-secondary)]">読み込み中...</p>;
  }

  return (
    <div className="max-w-[400px] mx-auto min-h-screen flex flex-col justify-center px-8 py-10">
      <h1 className="text-3xl font-bold text-center text-[var(--color-primary)] mb-2">
        StuNs
      </h1>
      <p className="mb-8 text-center text-sm text-[var(--color-text-secondary)]">学習SNSのアカウントを作成</p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label htmlFor="register-name" className="mb-1 block text-sm font-semibold text-[#3a3a3a]">
            名前
          </label>
          <input
            id="register-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="nickname"
            required
            placeholder="表示される名前"
            className="w-full border border-[var(--color-border)] bg-[var(--color-primary-light)] rounded-lg px-3 py-3 text-sm outline-none focus:border-[var(--color-primary)]"
          />
        </div>
        <div>
          <label htmlFor="register-email" className="mb-1 block text-sm font-semibold text-[#3a3a3a]">
            メールアドレス
          </label>
          <input
            id="register-email"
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
          id="register-password"
          label="パスワード"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          minLength={8}
          hint="8文字以上で入力してください。他のサービスと同じパスワードは避けるのがおすすめです。"
        />

        <label className="flex items-start gap-2 text-sm text-[#3a3a3a]">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            required
            className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-primary)]"
          />
          <span>
            <Link href="/terms" className="font-semibold text-[var(--color-primary)] underline">利用規約</Link>
            と
            <Link href="/privacy" className="font-semibold text-[var(--color-primary)] underline">プライバシーポリシー</Link>
            に同意します
          </span>
        </label>

        {error && <p role="alert" className="text-red-500 text-sm text-center">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="bg-[var(--color-primary)] text-white rounded-lg py-3 text-sm font-semibold mt-2 disabled:opacity-60"
        >
          {loading ? "登録中..." : "登録する"}
        </button>
      </form>

      <p className="mt-3 text-center text-xs text-[var(--color-text-secondary)]">
        安全管理のため、ログイン日時を記録します。管理者のみが確認できます。
      </p>

      <div className="flex items-center gap-3 my-6">
        <div className="flex-1 h-px bg-[var(--color-border)]" />
        <span className="text-xs text-[var(--color-text-secondary)]">または</span>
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
