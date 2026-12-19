"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  ChevronLeft,
  Info,
  KeyRound,
  Lock,
  Search,
  ShieldAlert,
  type LucideIcon,
} from "lucide-react";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import UserSearch from "@/components/UserSearch";
import PasswordInput from "@/components/PasswordInput";
import AdminBadge from "@/components/AdminBadge";
import ToggleSwitch from "@/components/ToggleSwitch";
import {
  fetchPushAvailability,
  getCurrentPushSubscription,
  isIOS,
  isPushSupported,
  isStandalone,
  subscribeToPush,
  unsubscribeFromPush,
} from "@/lib/push-client";
import type { NotificationSettings, NotificationType } from "@/lib/notifications";

const NOTIFICATION_LABELS: { type: NotificationType; label: string; description: string }[] = [
  { type: "follow", label: "フォロー", description: "誰かにフォローされたとき" },
  { type: "follow_request", label: "フォロー申請", description: "鍵アカウントへの申請が来たとき" },
  { type: "like_question", label: "質問へのいいね", description: "自分の質問にいいねされたとき" },
  { type: "comment", label: "コメント", description: "自分の質問にコメントされたとき" },
  { type: "like_comment", label: "コメントへのいいね", description: "自分のコメントにいいねされたとき" },
  { type: "repost", label: "リポスト", description: "自分の質問がリポストされたとき" },
];

const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  follow: true,
  follow_request: true,
  like_question: true,
  comment: true,
  like_comment: true,
  repost: true,
};

type SettingsSectionId =
  | "privacy"
  | "notifications"
  | "password"
  | "search"
  | "about"
  | "delete";

/**
 * 設定画面の開閉セクション。
 * 閉じている間も中身はマウントしたまま hidden にするので、
 * 入力途中で閉じても入力内容は消えない。
 */
function SettingsSection({
  id,
  title,
  subtitle,
  icon: Icon,
  open,
  onToggle,
  danger = false,
  children,
}: {
  id: SettingsSectionId;
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  open: boolean;
  onToggle: () => void;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="border-b border-[var(--color-border)]">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={`settings-section-${id}`}
        className="flex w-full items-center gap-3 px-4 py-4 text-left"
      >
        <Icon
          size={20}
          aria-hidden="true"
          className={`shrink-0 ${danger ? "text-red-600" : "text-[var(--color-primary)]"}`}
        />
        <span className="min-w-0 flex-1">
          <span
            className={`block text-sm font-semibold ${danger ? "text-red-700" : "text-[#3a3a3a]"}`}
          >
            {title}
          </span>
          {subtitle && <span className="block text-xs text-[var(--color-text-secondary)]">{subtitle}</span>}
        </span>
        <ChevronDown
          size={20}
          aria-hidden="true"
          className={`shrink-0 text-[var(--color-text-secondary)] transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      <div id={`settings-section-${id}`} hidden={!open} className="px-4 pb-4">
        {children}
      </div>
    </div>
  );
}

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
  const [pushAvailable, setPushAvailable] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMessage, setPushMessage] = useState("");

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
  const [openSection, setOpenSection] = useState<SettingsSectionId | null>(null);

  function toggleSection(id: SettingsSectionId) {
    setOpenSection((current) => (current === id ? null : id));
  }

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
    (async () => {
      const { available } = await fetchPushAvailability();
      setPushAvailable(available);
      if (available && isPushSupported()) {
        const subscription = await getCurrentPushSubscription().catch(() => null);
        setPushEnabled(Boolean(subscription));
      }
    })();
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

  async function handlePushChange(value: boolean) {
    setPushBusy(true);
    setPushMessage("");
    try {
      if (value) {
        const result = await subscribeToPush();
        if (result === "subscribed") {
          setPushEnabled(true);
        } else if (result === "denied") {
          setPushMessage(
            "通知が許可されませんでした。ブラウザやスマホの設定でStuNsの通知を許可してください。"
          );
        } else {
          setPushMessage("この端末ではプッシュ通知を設定できませんでした。");
        }
      } else {
        await unsubscribeFromPush();
        setPushEnabled(false);
      }
    } catch {
      setPushMessage("通信に失敗しました。もう一度お試しください");
    }
    setPushBusy(false);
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
    return <div className="text-center mt-10 text-[var(--color-text-secondary)]">読み込み中...</div>;
  }

  if (deleted) {
    return (
      <div className="mx-auto flex min-h-screen max-w-[480px] flex-col items-center justify-center bg-white px-6 text-center">
        <h1 className="text-lg font-bold">アカウントを削除しました</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--color-text-secondary)]">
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

      {isAdmin && (
        <div className="border-b border-[var(--color-border)] px-4 py-4">
          <Link href="/admin" className="text-sm font-semibold text-[var(--color-primary)]">
            管理者ページ
          </Link>
        </div>
      )}

      <SettingsSection
        id="privacy"
        title="アカウントの公開設定"
        subtitle={isPrivate ? "鍵アカウント：オン" : "鍵アカウント：オフ"}
        icon={Lock}
        open={openSection === "privacy"}
        onToggle={() => toggleSection("privacy")}
      >
        <div
          className="flex cursor-pointer items-center justify-between gap-3 py-1"
          onClick={() => {
            if (privacyLoaded && !privacySaving) handlePrivacyChange(!isPrivate);
          }}
        >
          <span>
            <span className="block text-sm font-medium">鍵アカウント</span>
            <span className="block text-xs text-[var(--color-text-secondary)]">
              オンにすると、承認したフォロワーだけが投稿を見られます
            </span>
          </span>
          <ToggleSwitch
            checked={isPrivate}
            disabled={!privacyLoaded || privacySaving}
            label="鍵アカウント"
            onChange={handlePrivacyChange}
          />
        </div>
        {privacySaving && <p className="mt-2 text-xs text-[var(--color-text-secondary)]">保存中...</p>}
      </SettingsSection>

      <SettingsSection
        id="notifications"
        title="通知設定"
        subtitle="通知の種類と、スマホへの通知"
        icon={Bell}
        open={openSection === "notifications"}
        onToggle={() => toggleSection("notifications")}
      >
        <p className="text-xs leading-5 text-[var(--color-text-secondary)]">
          オンにした種類の通知が、アプリ内の通知一覧（ベルマーク）に届きます。下の「スマホへの通知」をオンにすると、同じ種類の通知がスマホのホーム画面にも届きます。オフにした種類はどちらにも届かなくなります。
        </p>
        {pushAvailable && (
          <div className="mt-2 rounded-xl bg-[var(--color-primary-light)] px-3 py-1">
            <div
              className="flex cursor-pointer items-center justify-between gap-3 py-2"
              onClick={() => {
                if (!pushBusy && isPushSupported()) handlePushChange(!pushEnabled);
              }}
            >
              <span>
                <span className="block text-sm font-semibold">スマホへの通知</span>
                <span className="block text-xs text-[var(--color-text-secondary)]">
                  この端末のホーム画面に通知を出す
                </span>
              </span>
              <ToggleSwitch
                checked={pushEnabled}
                disabled={pushBusy || !isPushSupported()}
                label="この端末でプッシュ通知を受け取る"
                onChange={handlePushChange}
              />
            </div>
            {isIOS() && !isStandalone() && (
              <p className="pb-2 text-xs leading-5 text-[var(--color-text-secondary)]">
                iPhoneでは、Safariの共有ボタンから「ホーム画面に追加」し、追加したアイコンから開くと通知を受け取れます。
              </p>
            )}
            {pushMessage && (
              <p role="alert" className="pb-2 text-sm text-red-600">
                {pushMessage}
              </p>
            )}
          </div>
        )}
        <div className="mt-1 flex flex-col">
          {NOTIFICATION_LABELS.map(({ type, label, description }) => (
            <div
              key={type}
              className="flex cursor-pointer items-center justify-between gap-3 border-b border-[var(--color-border)] py-3 last:border-b-0"
              onClick={() => {
                if (notificationLoaded && notificationSaving === null) {
                  handleNotificationChange(type, !notificationSettings[type]);
                }
              }}
            >
              <span>
                <span className="block text-sm font-medium">{label}</span>
                <span className="block text-xs text-[var(--color-text-secondary)]">{description}</span>
              </span>
              <ToggleSwitch
                checked={notificationSettings[type]}
                disabled={!notificationLoaded || notificationSaving !== null}
                label={`${label}の通知`}
                onChange={(value) => handleNotificationChange(type, value)}
              />
            </div>
          ))}
        </div>
        {notificationSaving && <p className="mt-2 text-xs text-[var(--color-text-secondary)]">保存中...</p>}
        {notificationError && (
          <p role="alert" className="mt-2 text-sm text-red-600">
            {notificationError}
          </p>
        )}
      </SettingsSection>

      <SettingsSection
        id="password"
        title="パスワード変更"
        icon={KeyRound}
        open={openSection === "password"}
        onToggle={() => toggleSection("password")}
      >
        <form onSubmit={handlePasswordChange} className="flex flex-col gap-3">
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
          {passwordError && (
            <p role="alert" className="text-sm text-red-600">
              {passwordError}
            </p>
          )}
          {passwordMessage && (
            <p role="status" className="text-sm font-medium text-[var(--color-primary)]">
              {passwordMessage}
            </p>
          )}
          <button
            type="submit"
            disabled={passwordSaving}
            className="rounded-lg bg-[var(--color-primary)] py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {passwordSaving ? "変更中..." : "パスワードを変更する"}
          </button>
        </form>
      </SettingsSection>

      <SettingsSection
        id="search"
        title="友達を探す"
        subtitle="名前で検索"
        icon={Search}
        open={openSection === "search"}
        onToggle={() => toggleSection("search")}
      >
        <UserSearch />
      </SettingsSection>

      <SettingsSection
        id="about"
        title="StuNsについて"
        subtitle="利用規約・プライバシーポリシー"
        icon={Info}
        open={openSection === "about"}
        onToggle={() => toggleSection("about")}
      >
        <div className="flex flex-col gap-3 text-sm">
          <Link href="/terms" className="text-[var(--color-primary)]">
            利用規約
          </Link>
          <Link href="/privacy" className="text-[var(--color-primary)]">
            プライバシーポリシー
          </Link>
        </div>
      </SettingsSection>

      <div className="border-b border-[var(--color-border)] px-4 py-4">
        <button
          onClick={handleLogout}
          className="w-full text-left text-sm font-semibold text-red-500"
        >
          ログアウト
        </button>
      </div>

      <SettingsSection
        id="delete"
        title="アカウント削除"
        icon={ShieldAlert}
        danger
        open={openSection === "delete"}
        onToggle={() => toggleSection("delete")}
      >
        <p className="text-xs leading-5 text-[var(--color-text-secondary)]">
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
            <label
              htmlFor="settings-delete-confirmation"
              className="mb-1 block text-sm font-semibold text-[#3a3a3a]"
            >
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
          {deleteError && (
            <p role="alert" className="text-sm text-red-600">
              {deleteError}
            </p>
          )}
          <button
            type="submit"
            disabled={!canDelete}
            className="rounded-lg bg-red-600 py-3 text-sm font-semibold text-white disabled:opacity-40"
          >
            {deleting ? "削除中..." : "アカウントを完全に削除する"}
          </button>
        </form>
      </SettingsSection>
    </div>
  );
}
