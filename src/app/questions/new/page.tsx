"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NewQuestionPage() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [subject, setSubject] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setUploading(true);

    let imageUrl = null;

    if (file) {
      const formData = new FormData();
      formData.append("file", file);

      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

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
      body: JSON.stringify({ title, body, subject, imageUrl }),
    });

    const data = await res.json();
    setUploading(false);

    if (!res.ok) {
      setError(data.error || "投稿に失敗しました");
      return;
    }

    router.push("/");
  }

  return (
    <div style={{ maxWidth: 400, margin: "40px auto" }}>
      <h1>質問を投稿</h1>
      <form onSubmit={handleSubmit}>
        <div>
          <label>科目</label>
          <br />
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="例: 数学"
          />
        </div>
        <div>
          <label>タイトル</label>
          <br />
          <input value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <label>質問内容</label>
          <br />
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={5}
          />
        </div>
        <div>
          <label>画像（任意）</label>
          <br />
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
        </div>
        {error && <p style={{ color: "red" }}>{error}</p>}
        <button type="submit" disabled={uploading}>
          {uploading ? "投稿中..." : "投稿する"}
        </button>
      </form>
    </div>
  );
}
