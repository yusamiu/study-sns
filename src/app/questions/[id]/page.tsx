"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

type Question = {
  id: string;
  title: string;
  body: string;
  subject: string | null;
  imageUrl: string | null;
};

type Comment = {
  id: string;
  body: string;
  createdAt: string;
};

type CommentLikeState = {
  count: number;
  likedByMe: boolean;
};

export default function QuestionDetailPage() {
  const params = useParams();
  const id = params.id as string;

  const [question, setQuestion] = useState<Question | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState("");
  const [error, setError] = useState("");
  const [likeCount, setLikeCount] = useState(0);
  const [likedByMe, setLikedByMe] = useState(false);
  const [likeLoading, setLikeLoading] = useState(false);
  const [commentLikes, setCommentLikes] = useState<Record<string, CommentLikeState>>({});
  const [commentLikeLoading, setCommentLikeLoading] = useState<Record<string, boolean>>({});

  function loadQuestionLike() {
    fetch(`/api/questions/${id}/like`)
      .then((res) => res.json())
      .then((data) => {
        setLikeCount(data.count);
        setLikedByMe(data.likedByMe);
      });
  }

  function loadCommentLike(commentId: string) {
    fetch(`/api/comments/${commentId}/like`)
      .then((res) => res.json())
      .then((likeData) => {
        setCommentLikes((prev) => ({
          ...prev,
          [commentId]: likeData,
        }));
      });
  }

  function loadData() {
    fetch(`/api/questions/${id}`)
      .then((res) => res.json())
      .then((data) => {
        setQuestion(data.question);
        setComments(data.comments);

        data.comments.forEach((c: Comment) => {
          loadCommentLike(c.id);
        });
      });

    loadQuestionLike();
  }

  useEffect(() => {
    loadData();
  }, [id]);

  async function handleLike() {
    if (likeLoading) return;
    setLikeLoading(true);

    await fetch(`/api/questions/${id}/like`, { method: "POST" });
    await loadQuestionLike();

    setLikeLoading(false);
  }

  async function handleCommentLike(commentId: string) {
    if (commentLikeLoading[commentId]) return;
    setCommentLikeLoading((prev) => ({ ...prev, [commentId]: true }));

    await fetch(`/api/comments/${commentId}/like`, { method: "POST" });
    await loadCommentLike(commentId);

    setCommentLikeLoading((prev) => ({ ...prev, [commentId]: false }));
  }

  async function handleCommentSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const res = await fetch(`/api/questions/${id}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: newComment }),
    });

    const data = await res.json();

    if (!res.ok) {
      setError(data.error || "コメントに失敗しました");
      return;
    }

    setNewComment("");
    loadData();
  }

  if (!question) {
    return <p>読み込み中...</p>;
  }

  return (
    <div style={{ maxWidth: 500, margin: "40px auto" }}>
      <p style={{ fontSize: 12, color: "gray" }}>{question.subject}</p>
      <h1>{question.title}</h1>
      {question.imageUrl && (
        <img src={question.imageUrl} alt="" style={{ maxWidth: "100%" }} />
      )}
      <p>{question.body}</p>

      <button onClick={handleLike} disabled={likeLoading}>
        {likedByMe ? "♥ いいね済み" : "♡ いいね"}（{likeCount}）
      </button>

      <hr style={{ margin: "20px 0" }} />

      <h2>回答・コメント（{comments.length}）</h2>
      {comments.map((c) => {
        const likeState = commentLikes[c.id] || { count: 0, likedByMe: false };
        return (
          <div
            key={c.id}
            style={{ border: "1px solid #eee", padding: 10, marginBottom: 10 }}
          >
            <p>{c.body}</p>
            <button
              onClick={() => handleCommentLike(c.id)}
              disabled={commentLikeLoading[c.id]}
            >
              {likeState.likedByMe ? "♥" : "♡"}（{likeState.count}）
            </button>
          </div>
        );
      })}

      <form onSubmit={handleCommentSubmit}>
        <textarea
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          rows={3}
          placeholder="回答・コメントを書く"
        />
        {error && <p style={{ color: "red" }}>{error}</p>}
        <br />
        <button type="submit">送信する</button>
      </form>
    </div>
  );
}
