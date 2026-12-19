"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { Menu } from "lucide-react";
import AdminBadge from "@/components/AdminBadge";
import ProfileQuestionGrid from "@/components/ProfileQuestionGrid";
import Avatar from "@/components/Avatar";

type Question = {
  id: string;
  title: string;
  body: string;
  subject: string | null;
  imageUrl: string | null;
  createdAt: string;
  timelineKey: string;
  repostedBy: { id: string; name: string } | null;
};

type FollowSummary = {
  followerCount: number;
  followingCount: number;
};

type MeData = {
  id: string;
  name: string;
  bio: string | null;
  avatarUrl: string | null;
  isAdmin?: boolean;
};

export default function ProfilePage() {
  const { checking } = useRequireAuth();
  const [user, setUser] = useState<MeData | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [followSummary, setFollowSummary] = useState<FollowSummary>({
    followerCount: 0,
    followingCount: 0,
  });
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editBio, setEditBio] = useState("");
  const [uploading, setUploading] = useState(false);

useEffect(() => {
    fetch("/api/me").then((res) => {
      if (!res.ok) return; // 未ログイン時はここで終了(useRequireAuthがログイン画面へ移動させる)
      res.json().then((data: MeData) => {
        setUser(data);
        setEditName(data.name);
        setEditBio(data.bio ?? "");
        fetch(`/api/questions?userId=${data.id}`)
          .then((res) => res.json())
          .then((qData: Question[]) => setQuestions(Array.isArray(qData) ? qData : []));
        fetch(`/api/users/${data.id}/follow`)
          .then((res) => res.json())
          .then((followData) =>
            setFollowSummary({
              followerCount: followData.followerCount ?? 0,
              followingCount: followData.followingCount ?? 0,
            })
          );
      });
    });
  }, []);

  async function handleSaveProfile() {
    await fetch("/api/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: editName, bio: editBio }),
    });
    setUser((prev) => (prev ? { ...prev, name: editName, bio: editBio } : prev));
    setEditing(false);
  }

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch("/api/upload", { method: "POST", body: formData });
    const data = await res.json();

    await fetch("/api/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ avatarUrl: data.url }),
    });

    setUser((prev) => (prev ? { ...prev, avatarUrl: data.url } : prev));
    setUploading(false);
  }

  if (checking || !user) {
    return <div className="text-center mt-10 text-[var(--color-text-secondary)]">読み込み中...</div>;
  }

  return (
    <div className="max-w-[480px] mx-auto min-h-screen bg-white">
      {/* 上部バー */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--color-border)]">
        <span className="flex items-center gap-1.5 font-semibold text-sm">{user.name}{user.isAdmin && <AdminBadge />}</span>
        <Link href="/settings" aria-label="設定">
          <Menu size={22} className="text-[#3a3a3a]" />
        </Link>
      </div>

      {/* ヘッダー */}
      <div className="px-4 py-4 flex items-center gap-6">
        <label className="relative shrink-0 cursor-pointer">
          <Avatar src={user.avatarUrl} name={user.name} className="h-20 w-20" textClassName="text-2xl" />
          <input
            type="file"
            accept="image/*"
            className="hidden"
            aria-label="プロフィール画像を変更する"
            onChange={handleAvatarChange}
            disabled={uploading}
          />
        </label>

        <div className="flex-1 flex justify-around text-center">
          <div>
            <div className="font-bold text-lg">{questions.filter((q) => !q.repostedBy).length}</div>
            <div className="text-xs text-[var(--color-text-secondary)]">投稿</div>
          </div>
          <Link href="/profile/followers" className="block">
            <div className="font-bold text-lg">{followSummary.followerCount}</div>
            <div className="text-xs text-[var(--color-text-secondary)]">フォロワー</div>
          </Link>
          <Link href="/profile/following" className="block">
            <div className="font-bold text-lg">{followSummary.followingCount}</div>
            <div className="text-xs text-[var(--color-text-secondary)]">フォロー中</div>
          </Link>
        </div>
      </div>

      {/* 名前・自己紹介 */}
      <div className="px-4 pb-3">
        {editing ? (
          <div className="flex flex-col gap-2">
            <input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="border border-[var(--color-border)] rounded px-2 py-1 text-sm"
              placeholder="名前"
            />
            <textarea
              value={editBio}
              onChange={(e) => setEditBio(e.target.value)}
              className="border border-[var(--color-border)] rounded px-2 py-1 text-sm"
              placeholder="自己紹介"
            />
            <div className="flex gap-2">
              <button
                onClick={handleSaveProfile}
                className="flex-1 bg-[var(--color-primary)] text-white rounded py-1.5 text-sm font-semibold"
              >
                保存
              </button>
              <button
                onClick={() => setEditing(false)}
                className="flex-1 border border-[var(--color-border)] rounded py-1.5 text-sm"
              >
                キャンセル
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-1.5 font-semibold text-sm">{user.name}{user.isAdmin && <AdminBadge />}</div>
            {user.bio && <div className="text-sm text-[#3a3a3a] mt-1">{user.bio}</div>}
            <button
              onClick={() => setEditing(true)}
              className="mt-3 w-full border border-[var(--color-border)] rounded py-1.5 text-sm font-semibold"
            >
              プロフィールを編集
            </button>
          </>
        )}
      </div>

      {/* 3列グリッド（科目・投稿日つき） */}
      <ProfileQuestionGrid
        questions={questions}
        emptyTitle="投稿はまだありません"
        emptyDescription="質問を投稿すると、ここに一覧で表示されます。分からない問題から始めてみましょう。"
        emptyActionHref="/questions/new"
        emptyActionLabel="最初の質問を投稿する"
      />
    </div>
  );
}
