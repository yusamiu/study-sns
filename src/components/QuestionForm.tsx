"use client";

import { useEffect, useRef, useState } from "react";
import { Globe, ImagePlus, Lock, Users } from "lucide-react";
import {
  QUESTION_BODY_MAX_LENGTH,
  QUESTION_TITLE_MAX_LENGTH,
  SUBJECTS,
  type QuestionVisibility,
} from "@/lib/question-constants";

export type QuestionFormValues = {
  title: string;
  body: string;
  subject: string;
  visibility: QuestionVisibility;
  imageUrl: string | null;
};

type QuestionFormProps = {
  heading: string;
  submitLabel: string;
  submittingLabel: string;
  initialValues?: Partial<QuestionFormValues>;
  /** 保存に成功したらnull、失敗したら表示するエラーメッセージを返す */
  onSubmit: (values: QuestionFormValues) => Promise<string | null>;
  onCancel?: () => void;
};

export default function QuestionForm({
  heading,
  submitLabel,
  submittingLabel,
  initialValues,
  onSubmit,
  onCancel,
}: QuestionFormProps) {
  const [title, setTitle] = useState(initialValues?.title ?? "");
  const [body, setBody] = useState(initialValues?.body ?? "");
  const [subject, setSubject] = useState(initialValues?.subject ?? "");
  const [visibility, setVisibility] = useState<QuestionVisibility>(
    initialValues?.visibility ?? "public"
  );
  const [file, setFile] = useState<File | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(
    initialValues?.imageUrl ?? null
  );
  const [error, setError] = useState("");
  const [showValidation, setShowValidation] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const previewUrl = filePreviewUrl ?? existingImageUrl;
  const canSubmit = Boolean(title.trim() && body.trim()) && !submitting;

  useEffect(() => {
    return () => {
      if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    };
  }, [filePreviewUrl]);

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0] || null;
    setFile(selected);
    setFilePreviewUrl(selected ? URL.createObjectURL(selected) : null);
  }

  function clearFileSelection() {
    setFile(null);
    setFilePreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setShowValidation(true);
    setError("");

    if (!title.trim() || !body.trim()) {
      setError("タイトルと質問内容を入力してください");
      return;
    }

    setSubmitting(true);
    try {
      let imageUrl = existingImageUrl;
      if (file) {
        const formData = new FormData();
        formData.append("file", file);
        const uploadRes = await fetch("/api/upload", { method: "POST", body: formData });
        if (!uploadRes.ok) {
          setError("画像のアップロードに失敗しました");
          return;
        }
        const uploadData = await uploadRes.json();
        imageUrl = uploadData.url;
      }

      const submitError = await onSubmit({ title, body, subject, visibility, imageUrl });
      if (submitError) {
        setError(submitError);
      }
    } catch {
      setError("通信に失敗しました。もう一度お試しください");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-[480px] mx-auto min-h-screen bg-white">
      {/* ヘッダー */}
      <div className="sticky top-0 z-40 bg-white border-b border-[var(--color-border)] px-4 py-2.5 flex items-center justify-between gap-3">
        <h1 className="min-w-0 truncate text-lg font-bold">{heading}</h1>
        <div className="flex shrink-0 items-center gap-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-[var(--color-text-secondary)] disabled:opacity-50"
            >
              キャンセル
            </button>
          )}
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit}
            aria-disabled={!canSubmit}
            className="flex min-h-11 items-center rounded-full bg-[var(--color-primary)] px-5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-[#c7d7f5] disabled:text-white"
          >
            {submitting ? submittingLabel : submitLabel}
          </button>
        </div>
      </div>

      <div className="px-4 py-4 flex flex-col gap-4">
        {/* 科目選択(チップ) */}
        <div>
          <p className="text-sm font-semibold text-[#3a3a3a]">科目 <span className="font-normal text-[var(--color-text-secondary)]">（選ばない場合は「その他」）</span></p>
          <div className="relative mt-2">
          <div className="scrollbar-none flex gap-2 overflow-x-auto pb-1">
            {SUBJECTS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSubject(s)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-sm font-medium border ${
                  subject === s
                    ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]"
                    : "bg-white text-[#3a3a3a] border-[var(--color-border)]"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-white to-transparent" />
          </div>
        </div>

        {/* タイトル */}
        <div>
          <label htmlFor="question-title" className="text-sm font-semibold text-[#3a3a3a]">タイトル <span className="text-red-600">必須</span></label>
          <input
            id="question-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={QUESTION_TITLE_MAX_LENGTH}
            aria-invalid={showValidation && !title.trim()}
            placeholder="例: この問題の解き方が分かりません"
            className="w-full border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm mt-1"
          />
          <div className="mt-1 flex justify-between text-xs text-[var(--color-text-secondary)]">
            {showValidation && !title.trim() ? <span className="text-red-600">タイトルを入力してください</span> : <span>{QUESTION_TITLE_MAX_LENGTH}文字まで</span>}
            <span>{title.length}/{QUESTION_TITLE_MAX_LENGTH}</span>
          </div>
        </div>

        {/* 質問内容 */}
        <div>
          <label htmlFor="question-body" className="text-sm font-semibold text-[#3a3a3a]">質問内容 <span className="text-red-600">必須</span></label>
          <textarea
            id="question-body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={QUESTION_BODY_MAX_LENGTH}
            aria-invalid={showValidation && !body.trim()}
            rows={5}
            placeholder="どこが分からないか、詳しく書いてみましょう"
            className="w-full border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm mt-1"
          />
          <div className="mt-1 flex justify-between text-xs text-[var(--color-text-secondary)]">
            {showValidation && !body.trim() ? <span className="text-red-600">質問内容を入力してください</span> : <span>2,000文字まで</span>}
            <span>{body.length}/2,000</span>
          </div>
        </div>

        {/* 画像プレビュー・選択 */}
        <div>
          <p className="mb-1 text-sm font-semibold text-[#3a3a3a]">画像 <span className="font-normal text-[var(--color-text-secondary)]">（任意）</span></p>
          {previewUrl ? (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="添付画像を変更する"
                className="h-24 w-24 shrink-0 overflow-hidden rounded-lg border border-[var(--color-border)]"
              >
                <img src={previewUrl} alt="選択した画像のプレビュー" className="h-full w-full object-cover" />
              </button>
              <div className="flex flex-col items-start gap-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-sm font-semibold text-[var(--color-primary)]"
                >
                  画像を変更
                </button>
                {file ? (
                  <button
                    type="button"
                    onClick={clearFileSelection}
                    className="text-sm text-red-600"
                  >
                    選択を取り消す
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setExistingImageUrl(null)}
                    className="text-sm text-red-600"
                  >
                    画像を削除
                  </button>
                )}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--color-border)] bg-[var(--color-primary-light)] px-4 py-4"
            >
              <ImagePlus size={22} className="text-[var(--color-primary)]" />
              <span className="text-sm font-medium text-[var(--color-primary)]">画像を選択</span>
            </button>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileSelect}
            aria-label="質問に添付する画像を選択"
          />
        </div>

        <div>
          <p id="question-visibility-label" className="text-sm font-semibold text-[#3a3a3a]">公開範囲</p>
          <div
            role="radiogroup"
            aria-labelledby="question-visibility-label"
            className="mt-2 grid grid-cols-3 gap-2"
          >
            {(
              [
                { value: "public", label: "全体に公開", icon: Globe },
                { value: "followers", label: "フォロワー限定", icon: Users },
                { value: "close_friends", label: "親しい友達", icon: Lock },
              ] as const
            ).map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={visibility === value}
                onClick={() => setVisibility(value)}
                className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-semibold transition-colors ${
                  visibility === value
                    ? "border-[var(--color-primary)] bg-[var(--color-primary-light)] text-[var(--color-primary)]"
                    : "border-[var(--color-border)] bg-white text-[#3a3a3a]"
                }`}
              >
                <Icon size={18} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-[var(--color-text-secondary)]">鍵アカウントの場合は、承認したフォロワーだけが投稿を見られます。</p>
        </div>

        {error && <p className="text-red-500 text-sm">{error}</p>}
      </div>
    </div>
  );
}
