"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Ban, Flag, Link2, MoreHorizontal } from "lucide-react";
import ReportDialog from "@/components/ReportDialog";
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

type UserInfo = {
  id: string;
  name: string;
  bio: string | null;
  avatarUrl: string | null;
  isPrivate: boolean;
  isAdmin?: boolean;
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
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
    return <div className="text-center mt-10 text-[var(--color-text-secondary)]">読み込み中...</div>;
  }
  if (!targetUser) return <p className="mx-auto mt-10 max-w-[480px] px-4 text-center text-sm text-[#3a3a3a]">{blockInfo.blockedMe ? "このユーザーはあなたをブロックしています。" : "プロフィールを表示できません。"}</p>;

  return (
    <>
    <div className="max-w-[480px] mx-auto min-h-screen bg-white">
      {/* ヘッダー */}
      <div className="relative px-4 py-4 flex items-center gap-6">
        {viewerUserId && viewerUserId !== targetUserId && (
          <div className="absolute right-2 top-2">
            <button
              type="button"
              aria-label="その他の操作"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
              className="flex h-9 w-9 items-center justify-center rounded-full text-[#3a3a3a] hover:bg-[var(--color-primary-light)]"
            >
              <MoreHorizontal size={20} />
            </button>
            {menuOpen && (
              <>
                <button type="button" aria-label="メニューを閉じる" className="fixed inset-0 z-40 cursor-default" onClick={() => setMenuOpen(false)} />
                <div role="menu" className="absolute right-0 top-10 z-50 w-52 overflow-hidden rounded-xl border border-[var(--color-border)] bg-white shadow-lg">
                  <button type="button" role="menuitem" onClick={async () => { try { await navigator.clipboard.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setBlockError("リンクをコピーできませんでした"); } setMenuOpen(false); }} className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold hover:bg-[var(--color-primary-light)]">
                    <Link2 size={16} />リンクをコピー
                  </button>
                  <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); setReportOpen(true); }} className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold hover:bg-[var(--color-primary-light)]">
                    <Flag size={16} />このユーザーを通報
                  </button>
                  <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); handleBlock(); }} className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold text-red-700 hover:bg-red-50">
                    <Ban size={16} />{blockInfo.blockedByMe ? "ブロックを解除" : "ブロック"}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
        <Avatar src={targetUser.avatarUrl} name={targetUser.name} className="h-20 w-20" textClassName="text-2xl" />

        <div className="flex-1 flex justify-around pr-10 text-center">
          <div>
            <div className="font-bold text-lg">{questions.filter((q) => !q.repostedBy).length}</div>
            <div className="text-xs text-[var(--color-text-secondary)]">投稿</div>
          </div>
          <div>
            <div className="font-bold text-lg">{followInfo?.followerCount ?? 0}</div>
            <div className="text-xs text-[var(--color-text-secondary)]">フォロワー</div>
          </div>
          <div>
            <div className="font-bold text-lg">{followInfo?.followingCount ?? 0}</div>
            <div className="text-xs text-[var(--color-text-secondary)]">フォロー中</div>
          </div>
        </div>
      </div>

      {/* 名前・自己紹介・フォローボタン */}
      <div className="px-4 pb-3">
        <div className="flex items-center gap-1.5 font-semibold text-sm">{targetUser.name}{targetUser.isAdmin && <AdminBadge />}</div>
        {targetUser.isPrivate && <div className="mt-1 text-xs text-[var(--color-text-secondary)]">🔒 鍵アカウント</div>}
        {targetUser.bio && <div className="text-sm text-[#3a3a3a] mt-1">{targetUser.bio}</div>}

        <div className="mt-3">
        {blockInfo.blockedByMe ? (
          <p className="rounded bg-[#f5f5f5] px-3 py-2 text-center text-sm text-[var(--color-text-secondary)]">ブロック中です。このユーザーの投稿とメッセージは表示されません。</p>
        ) : (
          <div className="flex gap-2">
            <button
              onClick={handleFollow}
              disabled={following}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold ${
                followInfo?.status === "accepted" || followInfo?.status === "pending"
                  ? "border border-[var(--color-border)] text-[#3a3a3a]"
                  : "bg-[var(--color-primary)] text-white"
              }`}
            >
              {followInfo?.status === "accepted" && "フォロー中"}
              {followInfo?.status === "pending" && "申請中"}
              {(!followInfo || followInfo.status === "none") && "フォローする"}
            </button>
            {/* 鍵アカウントはフォロー承認済みの場合のみメッセージ可（API側でも403で制限） */}
            {viewerUserId && viewerUserId !== targetUserId && (!targetUser.isPrivate || followInfo?.status === "accepted") && <button onClick={handleStartMessage} disabled={messaging} className="flex-1 rounded-lg border border-[var(--color-primary)] py-2 text-sm font-semibold text-[var(--color-primary)] disabled:opacity-60">{messaging ? "準備中..." : "メッセージ"}</button>}
          </div>
        )}
        {blockError && <p role="alert" className="mt-2 text-sm text-red-600">{blockError}</p>}
        </div>
        {copied && <p role="status" className="mt-2 text-sm font-semibold text-emerald-700">リンクをコピーしました</p>}
        {messageError && <p className="mt-2 text-sm text-red-500">{messageError}</p>}
      </div>

      {!blockInfo.blockedByMe && targetUser.isPrivate && followInfo?.status !== "accepted" && (
        <p className="border-t border-[var(--color-border)] px-4 py-5 text-center text-sm text-[var(--color-text-secondary)]">
          承認されたフォロワーだけがこのアカウントの投稿を見られます。
        </p>
      )}

      {/* 3列グリッド（科目・投稿日つき） */}
      {!blockInfo.blockedByMe && <ProfileQuestionGrid questions={questions} />}
    </div>
    {reportOpen && <ReportDialog reportedUserId={targetUserId} targetLabel="このユーザー" onClose={() => setReportOpen(false)} />}
    </>
  );
}
