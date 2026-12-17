"use client";
import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus } from "lucide-react";
import { useRequireAuth } from "@/hooks/useRequireAuth";

const SUBJECTS = [
  "数学", "英語", "国語", "化学", "物理", "生物", "日本史", "世界史", "地理", "公共", "情報", "その他",
];

export default function NewQuestionPage() {
  const { checking } = useRequireAuth();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [subject, setSubject] = useState("");
  const [visibility, setVisibility] = useState<"public" | "followers" | "close_friends">("public");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [showValidation, setShowValidation] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0] || null;
    setFile(selected);
    setPreviewUrl(selected ? URL.createObjectURL(selected) : null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setShowValidation(true);
    setError("");

    if (!title.trim() || !body.trim()) {
      setError("タイトルと質問内容を入力してください");
      return;
    }

    setUploading(true);
    let imageUrl = null;
    if (file) {
      const formData = new FormData();
      formData.append("file", file);
      const uploadRes = await fetch("/api/upload", { method: "POST", body: formData });
      if (!uploadRes.ok) {
        setError("画像のアップロードに失敗しました");
        setUploading(false);
        return;
      }
      const uploadData = await uploadRes.json();
      imageUrl = uploadData.url;
    }

    const res = await fetch("/api/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, body, subject, imageUrl, visibility }),
    });
    const data = await res.json();
    setUploading(false);
    if (!res.ok) {
      setError(data.error || "投稿に失敗しました");
      return;
    }
    router.push("/");
  }

  if (checking) {
    return <div className="text-center mt-10 text-[#666]">読み込み中...</div>;
  }

  return (
    <div className="max-w-[480px] mx-auto min-h-screen bg-white">
      {/* ヘッダー */}
      <div className="sticky top-0 z-40 bg-white border-b border-[var(--color-border)] px-4 py-3 flex items-center justify-between">
        <h1 className="text-lg font-bold">新規投稿</h1>
        <button
          onClick={handleSubmit}
          disabled={uploading}
          className="text-[var(--color-primary)] font-semibold text-sm"
        >
          {uploading ? "投稿中..." : "投稿する"}
        </button>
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
            maxLength={80}
            aria-invalid={showValidation && !title.trim()}
            placeholder="例: この問題の解き方が分かりません"
            className="w-full border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm mt-1"
          />
          <div className="mt-1 flex justify-between text-xs text-[#666]">
            {showValidation && !title.trim() ? <span className="text-red-600">タイトルを入力してください</span> : <span>80文字まで</span>}
            <span>{title.length}/80</span>
          </div>
        </div>

        {/* 質問内容 */}
        <div>
          <label htmlFor="question-body" className="text-sm font-semibold text-[#3a3a3a]">質問内容 <span className="text-red-600">必須</span></label>
          <textarea
            id="question-body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={2000}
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
                <button
                  type="button"
                  onClick={() => {
                    setFile(null);
                    setPreviewUrl(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  className="text-sm text-red-600"
                >
                  画像を取り消す
                </button>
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
          <select id="question-visibility" value={visibility} onChange={(e) => setVisibility(e.target.value as typeof visibility)} className="mt-1 w-full rounded-lg border border-[var(--color-border)] bg-white px-3 py-2 text-sm">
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
