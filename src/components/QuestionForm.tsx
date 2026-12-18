"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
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
      <div className="sticky top-0 z-40 bg-white border-b border-[var(--color-border)] px-4 py-3 flex items-center justify-between">
        <h1 className="text-lg font-bold">{heading}</h1>
        <div className="flex items-center gap-4">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="text-sm font-semibold text-[#555] disabled:opacity-50"
            >
              キャンセル
            </button>
          )}
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="text-[var(--color-primary)] font-semibold text-sm disabled:opacity-50"
          >
            {submitting ? submittingLabel : submitLabel}
          </button>
        </div>
      </div>

      <div className="px-4 py-4 flex flex-col gap-4">
        {/* 科目選択(チップ) */}
        <div>
          <p className="text-sm font-semibold text-[#3a3a3a]">科目 <span className="font-normal text-[#666]">（選ばない場合は「その他」）</span></p>
          <div className="scrollbar-none flex gap-2 overflow-x-auto mt-2 pb-1">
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
          <div className="mt-1 flex justify-between text-xs text-[#666]">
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
          <div className="mt-1 flex justify-between text-xs text-[#666]">
            {showValidation && !body.trim() ? <span className="text-red-600">質問内容を入力してください</span> : <span>2,000文字まで</span>}
            <span>{body.length}/2,000</span>
          </div>
        </div>

        {/* 画像プレビュー・選択 */}
        <div>
          <p className="mb-1 text-sm font-semibold text-[#3a3a3a]">画像 <span className="font-normal text-[#666]">（任意）</span></p>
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
          <label htmlFor="question-visibility" className="text-sm font-semibold text-[#3a3a3a]">公開範囲</label>
          <select id="question-visibility" value={visibility} onChange={(e) => setVisibility(e.target.value as QuestionVisibility)} className="mt-1 w-full rounded-lg border border-[var(--color-border)] bg-white px-3 py-2 text-sm">
            <option value="public">全体に公開</option>
            <option value="followers">フォロワー限定</option>
            <option value="close_friends">親しい友達</option>
          </select>
          <p className="mt-1 text-xs text-[#666]">鍵アカウントの場合は、承認したフォロワーだけが投稿を見られます。</p>
        </div>

        {error && <p className="text-red-500 text-sm">{error}</p>}
      </div>
    </div>
  );
}
