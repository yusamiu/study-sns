"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Question = {
  id: string;
  title: string;
  body: string;
  subject: string | null;
  imageUrl: string | null;
  createdAt: string;
};

type LikeInfo = {
  count: number;
  likedByMe: boolean;
};

export default function ProfilePage() {
  const [user, setUser] = useState<{ id: string; name: string } | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [likes, setLikes] = useState<Record<string, LikeInfo>>({});
  const [commentCounts, setCommentCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    fetch("/api/me")
      .then((res) => res.json())
      .then((data) => {
        setUser(data);
        return fetch(`/api/questions?userId=${data.id}`);
      })
      .then((res) => res.json())
      .then((data: Question[]) => {
        setQuestions(data);
        data.forEach((q) => {
          // いいね情報を取得
          fetch(`/api/questions/${q.id}/like`)
            .then((res) => res.json())
            .then((likeData: LikeInfo) => {
              setLikes((prev) => ({ ...prev, [q.id]: likeData }));
            });
          // コメント一覧を取得し、件数を数える
          fetch(`/api/questions/${q.id}/comments`)
            .then((res) => res.json())
            .then((commentData: unknown[]) => {
              setCommentCounts((prev) => ({
                ...prev,
                [q.id]: commentData.length,
              }));
            });
        });
      });
  }, []);

  if (!user) {
    return <div>読み込み中...</div>;
  }

  return (
    <div style={{ maxWidth: 500, margin: "40px auto" }}>
      <h1>{user.name} さんのプロフィール</h1>
      <h2>投稿した質問一覧</h2>
      {questions.length === 0 ? (
        <p>まだ質問がありません</p>
      ) : (
        questions.map((q) => (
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
              <p>
                ❤ いいね（{likes[q.id]?.count ?? 0}）　
                回答・コメント（{commentCounts[q.id] ?? 0}）
              </p>
            </div>
          </Link>
        ))
      )}
    </div>
  );
}