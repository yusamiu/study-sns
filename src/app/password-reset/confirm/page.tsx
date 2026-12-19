"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import PasswordInput from "@/components/PasswordInput";

function PasswordResetConfirmForm() {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/password-reset/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword, confirmPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "再設定に失敗しました。もう一度お試しください");
        return;
      }
      setMessage(data.message);
      setTimeout(() => router.push("/login"), 2000);
    } catch {
      setError("再設定に失敗しました。もう一度お試しください");
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <p role="alert" className="text-center text-sm leading-6 text-[#3a3a3a]">
        リンクが正しくありません。メール内のリンクをそのまま開いてください。
      </p>
    );
  }

  if (message) {
    return (
      <p role="status" className="text-center text-sm leading-6 text-[#3a3a3a]">
        {message}
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <PasswordInput
        id="reset-new-password"
        label="新しいパスワード"
        value={newPassword}
        onChange={setNewPassword}
        autoComplete="new-password"
        hint="8文字以上で入力してください"
        minLength={8}
      />
      <PasswordInput
        id="reset-confirm-password"
        label="新しいパスワード（確認）"
        value={confirmPassword}
        onChange={setConfirmPassword}
        autoComplete="new-password"
        minLength={8}
      />
      {error && <p role="alert" className="text-red-500 text-sm text-center">{error}</p>}
      <button
        type="submit"
        disabled={loading}
        className="bg-[var(--color-primary)] text-white rounded-lg py-3 text-sm font-semibold mt-2 disabled:opacity-60"
      >
        {loading ? "再設定中..." : "パスワードを再設定"}
      </button>
    </form>
  );
}

export default function PasswordResetConfirmPage() {
  return (
    <div className="max-w-[400px] mx-auto min-h-screen flex flex-col justify-center px-8">
      <h1 className="text-3xl font-bold text-center text-[var(--color-primary)] mb-2">
        StuNs
      </h1>
      <p className="mb-8 text-center text-sm text-[var(--color-text-secondary)]">新しいパスワードの設定</p>
      <Suspense fallback={<p className="text-center text-sm text-[var(--color-text-secondary)]">読み込み中...</p>}>
        <PasswordResetConfirmForm />
      </Suspense>
      <p className="mt-8 text-center text-sm">
        <Link href="/login" className="text-[var(--color-primary)] font-semibold">
          ログインに戻る
        </Link>
      </p>
    </div>
  );
}
