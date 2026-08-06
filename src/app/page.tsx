"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type User = {
  id: string;
  name: string;
  email: string;
};
type Question = {
  id: string;
  title: string;
  body: string;
  subject: string | null;
  imageUrl: string | null;
  createdAt: string;
};

const SUBJECTS = [
  "数学",
  "英語",
  "国語",
  "化学",
  "物理",
  "生物",
  "日本史",
  "世界史",
  "地理",
  "公共",
];

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    fetch("/api/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setUser(data))
      .finally(() => setLoading(false));
    fetch("/api/questions")
      .then((res) => res.json())
      .then((data) => setQuestions(data));
  }, []);

  async function handleLogout() {
    await fetch("/api/logout", { method: "POST" });
    setUser(null);
    router.refresh();
  }

  if (loading) {
    return <p>読み込み中...</p>;
  }

  // 選択中の科目があれば絞り込み、なければ全部表示
  const filteredQuestions = selectedSubject
    ? questions.filter((q) => q.subject === selectedSubject)
    : questions;

  return (
    <div style={{ maxWidth: 500, margin: "40px auto" }}>
      <h1>Study SNS</h1>
      {user ? (
        <div>
          <p>ようこそ、{user.name}さん！</p>
          <button onClick={handleLogout}>ログアウト</button>
          {" | "}
          <Link href="/questions/new">質問を投稿する</Link>
          {" | "}
          <Link href="/profile">プロフィール</Link>
        </div>
      ) : (
        <div>
          <p>ログインしていません</p>
          <Link href="/login">ログイン</Link>
          {" | "}
          <Link href="/register">新規登録</Link>
        </div>
      )}
      <hr style={{ margin: "20px 0" }} />

      <h2>質問一覧</h2>

      <div style={{ marginBottom: 15 }}>
        <button
          onClick={() => setSelectedSubject(null)}
          style={{
            marginRight: 5,
            marginBottom: 5,
            fontWeight: selectedSubject === null ? "bold" : "normal",
          }}
        >
          すべて
        </button>
        {SUBJECTS.map((s) => (
          <button
            key={s}
            onClick={() => setSelectedSubject(s)}
            style={{
              marginRight: 5,
              marginBottom: 5,
              fontWeight: selectedSubject === s ? "bold" : "normal",
            }}
          >
            {s}
          </button>
        ))}
      </div>

      {filteredQuestions.length === 0 ? (
        <p>この科目の質問はまだありません</p>
      ) : (
        filteredQuestions.map((q) => (
          <Link
            key={q.id}
            href={`/questions/${q.id}`}
            style={{ textDecoration: "none", color: "inherit" }}
          >
            <div
              style={{
                border: "1px solid #ccc",
                padding: 10,
                marginBottom: 10,
              }}
            >
              <p style={{ fontSize: 12, color: "gray" }}>{q.subject}</p>
              <h3>{q.title}</h3>
              {q.imageUrl && (
                <img src={q.imageUrl} alt="" style={{ maxWidth: "100%" }} />
              )}
              <p>{q.body}</p>
            </div>
          </Link>
        ))
      )}
    </div>
  );
}