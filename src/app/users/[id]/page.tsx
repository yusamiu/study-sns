"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Flag } from "lucide-react";
import ReportDialog from "@/components/ReportDialog";

type Question = {
  id: string;
  title: string;
  body: string;
  subject: string | null;
  imageUrl: string | null;
  createdAt: string;
};

type UserInfo = {
  id: string;
  name: string;
  bio: string | null;
  avatarUrl: string | null;
  isPrivate: boolean;
};

type FollowInfo = {
  status: "none" | "pending" | "accepted";
  followerCount: number;
  followingCount: number;
};

type BlockInfo = { blockedByMe: boolean; blockedMe: boolean };

export default function UserProfilePage() {
  const params = useParams();
  const targetUserId = params.id as string;

  const [targetUser, setTargetUser] = useState<UserInfo | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [followInfo, setFollowInfo] = useState<FollowInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [following, setFollowing] = useState(false);
  const [viewerUserId, setViewerUserId] = useState<string | null>(null);
  const [messaging, setMessaging] = useState(false);
  const [messageError, setMessageError] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [blockInfo, setBlockInfo] = useState<BlockInfo>({ blockedByMe: false, blockedMe: false });
  const [blockError, setBlockError] = useState("");
  const router = useRouter();

  useEffect(() => {
    fetch("/api/me").then((res) => res.ok ? res.json() : null).then((data) => setViewerUserId(data?.id ?? null));
    fetch(`/api/users/${targetUserId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: UserInfo | null) => setTargetUser(data));
    fetch(`/api/questions?userId=${targetUserId}`)
      .then((res) => res.json())
      .then((data: Question[]) => setQuestions(Array.isArray(data) ? data : []));
    fetch(`/api/users/${targetUserId}/follow`)
      .then((res) => res.json())
      .then((data: FollowInfo) => setFollowInfo(data))
      .finally(() => setLoading(false));
    fetch(`/api/users/${targetUserId}/block`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: BlockInfo | null) => { if (data) setBlockInfo(data); });
  }, [targetUserId]);

  async function handleFollow() {
    if (following) return;
    setFollowing(true);
    await fetch(`/api/users/${targetUserId}/follow`, { method: "POST" });
    const refreshed = await fetch(`/api/users/${targetUserId}/follow`).then((r) => r.json());
    setFollowInfo(refreshed);
    setFollowing(false);
  }

  async function handleStartMessage() {
    if (messaging) return;
    setMessaging(true);
    setMessageError("");
    const response = await fetch("/api/conversations/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetUserId }),
    });
    const result = await response.json();
    setMessaging(false);
    if (!response.ok) {
      setMessageError(result.error ?? "メッセージを始められませんでした");
      return;
    }
    router.push(`/messages/${result.conversationId}`);
  }

  async function handleBlock() {
    const willBlock = !blockInfo.blockedByMe;
    if (willBlock && !window.confirm("このユーザーをブロックしますか？相互フォローは解除され、投稿やメッセージが見えなくなります。")) return;
    setBlockError("");
    try {
      const response = await fetch(`/api/users/${targetUserId}/block`, { method: willBlock ? "POST" : "DELETE" });
      const result = await response.json();
      if (!response.ok) {
        setBlockError(result.error ?? "ブロック設定を変更できませんでした");
        return;
      }
      setBlockInfo((current) => ({ ...current, blockedByMe: willBlock }));
      if (willBlock) {
        setFollowInfo((current) => current ? { ...current, status: "none" } : current);
        setQuestions([]);
      }
    } catch {
      setBlockError("通信に失敗しました。もう一度お試しください");
    }
  }

  if (loading) {
    return <div className="text-center mt-10 text-[#666]">読み込み中...</div>;
  }
  if (!targetUser) return <p className="mx-auto mt-10 max-w-[480px] px-4 text-center text-sm text-[#3a3a3a]">{blockInfo.blockedMe ? "このユーザーはあなたをブロックしています。" : "プロフィールを表示できません。"}</p>;

  return (
    <>
    <div className="max-w-[480px] mx-auto min-h-screen bg-white">
      {/* ヘッダー */}
      <div className="px-4 py-4 flex items-center gap-6">
        <div className="w-20 h-20 rounded-full overflow-hidden bg-[var(--color-primary-light)] flex items-center justify-center shrink-0">
          {targetUser.avatarUrl ? (
            <img src={targetUser.avatarUrl} alt="" className="w-full h-full object-cover" />
          ) : (
            <span className="text-2xl font-bold text-[var(--color-primary)]">
              {targetUser.name[0]}
            </span>
          )}
        </div>

        <div className="flex-1 flex justify-around text-center">
          <div>
            <div className="font-bold text-lg">{questions.length}</div>
            <div className="text-xs text-[#666]">投稿</div>
          </div>
          <div>
            <div className="font-bold text-lg">{followInfo?.followerCount ?? 0}</div>
            <div className="text-xs text-[#666]">フォロワー</div>
          </div>
          <div>
            <div className="font-bold text-lg">{followInfo?.followingCount ?? 0}</div>
            <div className="text-xs text-[#666]">フォロー中</div>
          </div>
        </div>
      </div>

      {/* 名前・自己紹介・フォローボタン */}
      <div className="px-4 pb-3">
        <div className="font-semibold text-sm">{targetUser.name}</div>
        {targetUser.isPrivate && <div className="mt-1 text-xs text-[#666]">🔒 鍵アカウント</div>}
        {targetUser.bio && <div className="text-sm text-[#3a3a3a] mt-1">{targetUser.bio}</div>}

        <div className="mt-3 flex flex-col gap-2">
        {blockInfo.blockedByMe ? (
          <p className="rounded bg-[#f5f5f5] px-3 py-2 text-center text-sm text-[#555]">ブロック中です。このユーザーの投稿とメッセージは表示されません。</p>
        ) : (
          <>
            <button
              onClick={handleFollow}
              disabled={following}
              className={`w-full rounded py-2 text-sm font-semibold ${
                followInfo?.status === "accepted" || followInfo?.status === "pending"
                  ? "border border-[var(--color-border)] text-[#3a3a3a]"
                  : "bg-[var(--color-primary)] text-white"
              }`}
            >
              {followInfo?.status === "accepted" && "フォロー中（タップで解除）"}
              {followInfo?.status === "pending" && "申請中（タップで取消）"}
              {(!followInfo || followInfo.status === "none") && "フォローする"}
            </button>
            {viewerUserId && viewerUserId !== targetUserId && <button onClick={handleStartMessage} disabled={messaging} className="w-full rounded border border-[var(--color-primary)] py-2 text-sm font-semibold text-[var(--color-primary)] disabled:opacity-60">{messaging ? "準備中..." : "メッセージ"}</button>}
            {viewerUserId && viewerUserId !== targetUserId && <button onClick={() => setReportOpen(true)} className="flex w-full items-center justify-center gap-2 rounded border border-[var(--color-border)] py-2 text-sm text-[#3a3a3a]"><Flag size={16} />このユーザーを通報</button>}
          </>
        )}
        {viewerUserId && viewerUserId !== targetUserId && (
          <button onClick={handleBlock} className="w-full rounded border border-red-200 py-2 text-sm font-semibold text-red-700">
            {blockInfo.blockedByMe ? "ブロックを解除" : "ブロック"}
          </button>
        )}
        {blockError && <p role="alert" className="text-sm text-red-600">{blockError}</p>}
        </div>
        {messageError && <p className="mt-2 text-sm text-red-500">{messageError}</p>}
      </div>

      {!blockInfo.blockedByMe && targetUser.isPrivate && followInfo?.status !== "accepted" && (
        <p className="border-t border-[var(--color-border)] px-4 py-5 text-center text-sm text-[#666]">
          承認されたフォロワーだけがこのアカウントの投稿を見られます。
        </p>
      )}

      {/* 3列グリッド */}
      {!blockInfo.blockedByMe && <div className="grid grid-cols-3 gap-[2px] border-t border-[var(--color-border)]">
        {questions.map((q) => (
          <Link key={q.id} href={`/questions/${q.id}`} className="aspect-square bg-[var(--color-primary-light)]">
            {q.imageUrl ? (
              <img src={q.imageUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[10px] text-[var(--color-primary)] p-1 text-center">
                {q.title}
              </div>
            )}
          </Link>
        ))}
      </div>}
    </div>
    {reportOpen && <ReportDialog reportedUserId={targetUserId} targetLabel="このユーザー" onClose={() => setReportOpen(false)} />}
    </>
  );
}
