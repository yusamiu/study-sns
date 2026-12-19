"use client";

import { useRouter } from "next/navigation";
import QuestionForm, { type QuestionFormValues } from "@/components/QuestionForm";
import { useRequireAuth } from "@/hooks/useRequireAuth";

export default function NewQuestionPage() {
  const { checking } = useRequireAuth();
  const router = useRouter();

  async function handleSubmit(values: QuestionFormValues) {
    const res = await fetch("/api/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return data?.error || "投稿に失敗しました";
    }
    router.push("/");
    return null;
  }

  if (checking) {
    return <div className="text-center mt-10 text-[var(--color-text-secondary)]">読み込み中...</div>;
  }

  return (
    <QuestionForm
      heading="質問する"
      submitLabel="質問を投稿"
      submittingLabel="投稿中..."
      onSubmit={handleSubmit}
      onCancel={() => router.back()}
    />
  );
}
