"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import QuestionForm, { type QuestionFormValues } from "@/components/QuestionForm";
import { SUBJECTS, type QuestionVisibility } from "@/lib/question-constants";

type EditableQuestion = {
  title: string;
  body: string;
  subject: string | null;
  imageUrl: string | null;
  visibility: QuestionVisibility;
};

export default function EditQuestionPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [initialValues, setInitialValues] = useState<QuestionFormValues | null>(null);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/questions/${id}`)
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(data?.error || "投稿を読み込めませんでした");
        }
        return data;
      })
      .then((data) => {
        if (cancelled) return;
        const question = data.question as EditableQuestion & { userId: string };
        if (!data.viewerUserId) {
          setLoadError("ログインしてください");
          return;
        }
        if (data.viewerUserId !== question.userId) {
          setLoadError("投稿した本人だけが編集できます");
          return;
        }
        setInitialValues({
          title: question.title,
          body: question.body,
          subject:
            question.subject && (SUBJECTS as readonly string[]).includes(question.subject)
              ? question.subject
              : "",
          visibility: question.visibility,
          imageUrl: question.imageUrl,
        });
      })
      .catch((error: Error) => {
        if (!cancelled) setLoadError(error.message);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function handleSubmit(values: QuestionFormValues) {
    const res = await fetch(`/api/questions/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      // 古い画像の削除だけ失敗した場合もここに来る。編集自体は保存済みなので、
      // メッセージで伝え、キャンセルで詳細へ戻れるようにする。
      return data?.error || "編集を保存できませんでした";
    }
    router.replace(`/questions/${id}?edited=1`);
    return null;
  }

  if (loadError) {
    return (
      <div className="max-w-[480px] mx-auto min-h-screen bg-white px-4 py-10 text-center">
        <p className="text-sm text-red-600">{loadError}</p>
        <button
          type="button"
          onClick={() => router.replace(`/questions/${id}`)}
          className="mt-4 rounded-full border border-[var(--color-primary)] px-4 py-1.5 text-sm font-semibold text-[var(--color-primary)]"
        >
          投稿に戻る
        </button>
      </div>
    );
  }

  if (!initialValues) {
    return <p className="text-center mt-10 text-[var(--color-text-secondary)]">読み込み中...</p>;
  }

  return (
    <QuestionForm
      heading="投稿を編集"
      submitLabel="保存する"
      submittingLabel="保存中..."
      initialValues={initialValues}
      onSubmit={handleSubmit}
      onCancel={() => router.replace(`/questions/${id}`)}
    />
  );
}
