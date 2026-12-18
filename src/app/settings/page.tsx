"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import UserSearch from "@/components/UserSearch";
import PasswordInput from "@/components/PasswordInput";
import AdminBadge from "@/components/AdminBadge";
import type { NotificationSettings, NotificationType } from "@/lib/notifications";

const NOTIFICATION_LABELS: { type: NotificationType; label: string; description: string }[] = [
  { type: "follow", label: "フォロー", description: "誰かにフォローされたとき" },
  { type: "follow_request", label: "フォロー申請", description: "鍵アカウントへの申請が来たとき" },
  { type: "like_question", label: "質問へのいいね", description: "自分の質問にいいねされたとき" },
  { type: "comment", label: "コメント", description: "自分の質問にコメントされたとき" },
  { type: "like_comment", label: "コメントへのいいね", description: "自分のコメントにいいねされたとき" },
];

const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  follow: true,
  follow_request: true,
  like_question: true,
  comment: true,
  like_comment: true,
};

export default function SettingsPage() {
  const { checking } = useRequireAuth();
  const [isPrivate, setIsPrivate] = useState(false);
  const [privacyLoaded, setPrivacyLoaded] = useState(false);
  const [privacySaving, setPrivacySaving] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const router = useRouter();

  const [notificationSettings, setNotificationSettings] =
    useState<NotificationSettings>(DEFAULT_NOTIFICATION_SETTINGS);
  const [notificationLoaded, setNotificationLoaded] = useState(false);
  const [notificationSaving, setNotificationSaving] = useState<NotificationType | null>(null);
  const [notificationError, setNotificationError] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deleteUnderstood, setDeleteUnderstood] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [deleted, setDeleted] = useState(false);

  useEffect(() => {
    fetch("/api/me").then((res) => res.ok ? res.json() : null).then((data) => {
      if (data) {
        setIsPrivate(Boolean(data.isPrivate));
        setIsAdmin(Boolean(data.isAdmin));
      }
      setPrivacyLoaded(true);
    });
    fetch("/api/me/notification-settings")
      .then((res) => res.ok ? res.json() : null)
      .then((data) => {
        if (data) setNotificationSettings({ ...DEFAULT_NOTIFICATION_SETTINGS, ...data });
        setNotificationLoaded(true);
      })
      .catch(() => setNotificationLoaded(true));
  }, []);

  async function handlePrivacyChange(value: boolean) {
    setIsPrivate(value);
    setPrivacySaving(true);
    const res = await fetch("/api/me", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isPrivate: value }) });
    if (!res.ok) setIsPrivate(!value);
    setPrivacySaving(false);
  }

  async function handleNotificationChange(type: NotificationType, value: boolean) {
    const previous = notificationSettings[type];
    setNotificationSettings((current) => ({ ...current, [type]: value }));
    setNotificationSaving(type);
    setNotificationError("");
    try {
      const res = await fetch("/api/me/notification-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [type]: value }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setNotificationSettings((current) => ({ ...current, [type]: previous }));
        setNotificationError(data?.error ?? "通知設定を保存できませんでした");
      } else if (data) {
        setNotificationSettings({ ...DEFAULT_NOTIFICATION_SETTINGS, ...data });
      }
    } catch {
      setNotificationSettings((current) => ({ ...current, [type]: previous }));
      setNotificationError("通信に失敗しました。もう一度お試しください");
    }
    setNotificationSaving(null);
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPasswordMessage("");
    setPasswordError("");
    if (newPassword.length < 8) {
      setPasswordError("新しいパスワードは8文字以上で入力してください");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("新しいパスワードと確認用パスワードが一致しません");
      return;
    }
    setPasswordSaving(true);
    try {
      const res = await fetch("/api/me/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setPasswordError(data?.error ?? "パスワードを変更できませんでした");
      } else {
        setPasswordMessage(data?.message ?? "パスワードを変更しました");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } catch {
      setPasswordError("通信に失敗しました。もう一度お試しください");
    }
    setPasswordSaving(false);
  }

  async function handleDeleteAccount(e: React.FormEvent) {
    e.preventDefault();
    setDeleteError("");
    setDeleting(true);
    try {
      const res = await fetch("/api/me", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: deletePassword, confirmation: deleteConfirmation }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setDeleteError(data?.error ?? "アカウントを削除できませんでした");
        setDeleting(false);
        return;
      }
      setDeleted(true);
    } catch {
      setDeleteError("通信に失敗しました。もう一度お試しください");
      setDeleting(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/logout", { method: "POST" });
    router.push("/login");
  }

  if (checking) {
    return <div className="text-center mt-10 text-[#666]">読み込み中...</div>;
  }

  if (deleted) {
    return (
      <div className="mx-auto flex min-h-screen max-w-[480px] flex-col items-center justify-center bg-white px-6 text-center">
        <h1 className="text-lg font-bold">アカウントを削除しました</h1>
        <p className="mt-2 text-sm leading-6 text-[#666]">
          投稿やメッセージなどの関連データも削除されました。
          <br />
          StuNsを使ってくれてありがとうございました。
        </p>
        <Link
          href="/login"
          className="mt-6 rounded-lg bg-[var(--color-primary)] px-6 py-3 text-sm font-semibold text-white"
        >
          ログイン画面へ
        </Link>
      </div>
    );
  }

  const canDelete =
    deletePassword.length > 0 && deleteConfirmation === "削除" && deleteUnderstood && !deleting;

  return (
    <div className="max-w-[480px] mx-auto min-h-screen bg-white">
      <div className="sticky top-0 z-40 bg-white border-b border-[var(--color-border)] px-4 py-3 flex items-center gap-2">
        <Link href="/profile" aria-label="プロフィールに戻る" className="flex h-9 w-9 items-center justify-center">
          <ChevronLeft size={24} className="text-[#3a3a3a]" />
        </Link>
        <h1 className="text-lg font-bold">設定</h1>
        {isAdmin && <AdminBadge />}
      </div>

      {isAdmin && <div className="border-b border-[var(--color-border)] px-4 py-3"><Link href="/admin" className="text-sm font-semibold text-[var(--color-primary)]">管理者ページ</Link></div>}

      {/* アカウントの公開設定 */}
      <div className="border-b border-[var(--color-border)] px-4 py-4">
        <h2 className="text-sm font-semibold text-[#3a3a3a]">アカウントの公開設定</h2>
        <label className="mt-3 flex items-center justify-between gap-3">
          <span><span className="block text-sm font-medium">鍵アカウント</span><span className="block text-xs text-[#666]">オンにすると、承認したフォロワーだけが投稿を見られます</span></span>
          <input type="checkbox" checked={isPrivate} disabled={!privacyLoaded || privacySaving} onChange={(e) => handlePrivacyChange(e.target.checked)} className="h-5 w-5 accent-[var(--color-primary)]" />
        </label>
        {privacySaving && <p className="mt-2 text-xs text-[#666]">保存中...</p>}
      </div>

      {/* 通知設定 */}
      <div className="border-b border-[var(--color-border)] px-4 py-4">
        <h2 className="text-sm font-semibold text-[#3a3a3a]">通知設定</h2>
        <p className="mt-1 text-xs text-[#666]">オフにした種類の通知は届かなくなります。</p>
        <div className="mt-2 flex flex-col">
          {NOTIFICATION_LABELS.map(({ type, label, description }) => (
            <label key={type} className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] py-3 last:border-b-0">
              <span>
                <span className="block text-sm font-medium">{label}</span>
                <span className="block text-xs text-[#666]">{description}</span>
              </span>
              <input
                type="checkbox"
                checked={notificationSettings[type]}
                disabled={!notificationLoaded || notificationSaving !== null}
                onChange={(e) => handleNotificationChange(type, e.target.checked)}
                className="h-5 w-5 shrink-0 accent-[var(--color-primary)]"
                aria-label={`${label}の通知`}
              />
            </label>
          ))}
        </div>
        {notificationSaving && <p className="mt-2 text-xs text-[#666]">保存中...</p>}
        {notificationError && <p role="alert" className="mt-2 text-sm text-red-600">{notificationError}</p>}
      </div>

      {/* パスワード変更 */}
      <div className="border-b border-[var(--color-border)] px-4 py-4">
        <h2 className="text-sm font-semibold text-[#3a3a3a]">パスワード変更</h2>
        <form onSubmit={handlePasswordChange} className="mt-3 flex flex-col gap-3">
          <PasswordInput
            id="settings-current-password"
            label="現在のパスワード"
            value={currentPassword}
            onChange={setCurrentPassword}
            autoComplete="current-password"
          />
          <PasswordInput
            id="settings-new-password"
            label="新しいパスワード"
            value={newPassword}
            onChange={setNewPassword}
            autoComplete="new-password"
            hint="8文字以上で入力してください"
            minLength={8}
          />
          <PasswordInput
            id="settings-confirm-password"
            label="新しいパスワード（確認）"
            value={confirmPassword}
            onChange={setConfirmPassword}
            autoComplete="new-password"
            minLength={8}
          />
          {passwordError && <p role="alert" className="text-sm text-red-600">{passwordError}</p>}
          {passwordMessage && <p role="status" className="text-sm font-medium text-[var(--color-primary)]">{passwordMessage}</p>}
          <button
            type="submit"
            disabled={passwordSaving}
            className="rounded-lg bg-[var(--color-primary)] py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {passwordSaving ? "変更中..." : "パスワードを変更する"}
          </button>
        </form>
      </div>

      <div className="border-b border-[var(--color-border)] px-4 py-4">
        <UserSearch />
      </div>

      <div className="border-b border-[var(--color-border)] px-4 py-4">
        <h2 className="text-sm font-semibold text-[#3a3a3a]">StuNsについて</h2>
        <div className="mt-2 flex flex-col gap-2 text-sm">
          <Link href="/terms" className="text-[var(--color-primary)]">利用規約</Link>
          <Link href="/privacy" className="text-[var(--color-primary)]">プライバシーポリシー</Link>
        </div>
      </div>

      <div className="border-b border-[var(--color-border)] px-4 py-4">
        <button
          onClick={handleLogout}
          className="w-full text-red-500 text-sm font-semibold text-left"
        >
          ログアウト
        </button>
      </div>

      {/* アカウント削除 */}
      <div className="px-4 py-4">
        <h2 className="text-sm font-semibold text-red-700">アカウント削除</h2>
        <p className="mt-1 text-xs leading-5 text-[#666]">
          アカウントを削除すると、投稿・コメント・いいね・フォロー関係・メッセージ・通知などの関連データも削除され、元に戻せません。
        </p>
        <form onSubmit={handleDeleteAccount} className="mt-3 flex flex-col gap-3">
          <PasswordInput
            id="settings-delete-password"
            label="パスワード"
            value={deletePassword}
            onChange={setDeletePassword}
            autoComplete="current-password"
          />
          <div>
            <label htmlFor="settings-delete-confirmation" className="mb-1 block text-sm font-semibold text-[#3a3a3a]">
              確認のため「削除」と入力してください
            </label>
            <input
              id="settings-delete-confirmation"
              type="text"
              value={deleteConfirmation}
              onChange={(e) => setDeleteConfirmation(e.target.value)}
              autoComplete="off"
              placeholder="削除"
              className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-primary-light)] px-3 py-3 text-sm outline-none focus:border-red-500"
            />
          </div>
          <label className="flex items-start gap-2 text-sm text-[#3a3a3a]">
            <input
              type="checkbox"
              checked={deleteUnderstood}
              onChange={(e) => setDeleteUnderstood(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-red-600"
            />
            <span>削除すると元に戻せないことを理解しました</span>
          </label>
          {deleteError && <p role="alert" className="text-sm text-red-600">{deleteError}</p>}
          <button
            type="submit"
            disabled={!canDelete}
            className="rounded-lg bg-red-600 py-3 text-sm font-semibold text-white disabled:opacity-40"
          >
            {deleting ? "削除中..." : "アカウントを完全に削除する"}
          </button>
        </form>
      </div>
    </div>
  );
}
