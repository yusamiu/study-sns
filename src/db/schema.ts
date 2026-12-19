import { sqliteTable, text, integer, uniqueIndex, index } from "drizzle-orm/sqlite-core";

// ユーザーテーブル
export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  isPrivate: integer("is_private", { mode: "boolean" }).notNull().default(false),
  isAdmin: integer("is_admin", { mode: "boolean" }).notNull().default(false),
  // 通知設定。既存ユーザーも含め、初期値はすべて通知オン。
  notifyFollow: integer("notify_follow", { mode: "boolean" }).notNull().default(true),
  notifyFollowRequest: integer("notify_follow_request", { mode: "boolean" }).notNull().default(true),
  notifyLikeQuestion: integer("notify_like_question", { mode: "boolean" }).notNull().default(true),
  notifyComment: integer("notify_comment", { mode: "boolean" }).notNull().default(true),
  notifyLikeComment: integer("notify_like_comment", { mode: "boolean" }).notNull().default(true),
  notifyRepost: integer("notify_repost", { mode: "boolean" }).notNull().default(true),
  avatarUrl: text("avatar_url"),
  bio: text("bio"),
  // セッション失効用。パスワード変更・再設定のたびに増やし、
  // 古いバージョンのセッショントークンを無効にする。
  sessionVersion: integer("session_version").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});
// パスワード再設定トークン。トークン本体は保存せず、SHA-256ハッシュのみ保存する。
export const passwordResetTokens = sqliteTable("password_reset_tokens", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  usedAt: integer("used_at", { mode: "timestamp" }),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});
// 成功したログインの記録。IPアドレスやパスワードは保存しない。
export const loginEvents = sqliteTable("login_events", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  loggedInAt: integer("logged_in_at", { mode: "timestamp" }).notNull(),
});
// 質問投稿テーブル
export const questions = sqliteTable("questions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  title: text("title").notNull(),
  body: text("body").notNull(),
  imageUrl: text("image_url"),
  subject: text("subject"),
  acceptedCommentId: text("accepted_comment_id"),
  visibility: text("visibility", { enum: ["public", "followers", "close_friends"] }).notNull().default("public"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  // 編集した日時。未編集の投稿はnull。
  updatedAt: integer("updated_at", { mode: "timestamp" }),
  // 閲覧数。投稿者本人以外の閲覧を数える（詳細画面を開いたとき）。
  viewCount: integer("view_count").notNull().default(0),
});
// コメント・回答テーブル
export const comments = sqliteTable("comments", {
  id: text("id").primaryKey(),
  questionId: text("question_id").notNull().references(() => questions.id),
  userId: text("user_id").notNull().references(() => users.id),
  body: text("body").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});
// いいねテーブル
export const likes = sqliteTable("likes", {
  id: text("id").primaryKey(),
  questionId: text("question_id").notNull().references(() => questions.id),
  userId: text("user_id").notNull().references(() => users.id),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});
// コメントいいねテーブル
export const commentLikes = sqliteTable("comment_likes", {
  id: text("id").primaryKey(),
  commentId: text("comment_id").notNull().references(() => comments.id),
  userId: text("user_id").notNull().references(() => users.id),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});
// フォローテーブル
export const follows = sqliteTable("follows", {
  id: text("id").primaryKey(),
  followerId: text("follower_id").notNull().references(() => users.id), // フォローする側(申請した人)
  followingId: text("following_id").notNull().references(() => users.id), // フォローされる側(申請された人)
  status: text("status", { enum: ["pending", "accepted"] }).notNull(), // pending=申請中, accepted=承認済み
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});
// 親しい友達（登録した本人から相手への一方向の関係）
export const closeFriends = sqliteTable("close_friends", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  friendId: text("friend_id").notNull().references(() => users.id),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});
// 会話(チャットルーム)テーブル
export const conversations = sqliteTable("conversations", {
  id: text("id").primaryKey(),
  user1Id: text("user1_id").notNull().references(() => users.id), // 会話に参加する1人目
  user2Id: text("user2_id").notNull().references(() => users.id), // 会話に参加する2人目
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

// メッセージテーブル
export const messages = sqliteTable("messages", {
  id: text("id").primaryKey(),
  conversationId: text("conversation_id").notNull().references(() => conversations.id),
  senderId: text("sender_id").notNull().references(() => users.id),
  body: text("body"), // 文章(画像だけの場合はnullでもOK)
  imageUrl: text("image_url"), // 画像(任意)
  // 既存メッセージは移行時に既読扱いにし、新規メッセージは作成時に未読を明示する。
  isRead: integer("is_read", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});
// 通知テーブル
export const notifications = sqliteTable("notifications", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id), // 通知を受け取る人
  fromUserId: text("from_user_id").notNull().references(() => users.id), // 通知を発生させた人
  type: text("type", {
    enum: ["follow", "follow_request", "like_question", "comment", "like_comment", "repost"],
  }).notNull(),
  questionId: text("question_id").references(() => questions.id), // 関連する質問(あれば)
  commentId: text("comment_id").references(() => comments.id), // 関連するコメント(あれば)
  isRead: integer("is_read", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

// ユーザー・投稿の通報。管理者が内容を確認する。
export const reports = sqliteTable("reports", {
  id: text("id").primaryKey(),
  reporterId: text("reporter_id").notNull().references(() => users.id),
  reportedUserId: text("reported_user_id").notNull().references(() => users.id),
  questionId: text("question_id"),
  reason: text("reason", { enum: ["harassment", "inappropriate", "spam", "other"] }).notNull(),
  details: text("details"),
  status: text("status", { enum: ["pending", "reviewed"] }).notNull().default("pending"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

// ブロック関係。blockerId が相手をブロックしたユーザー。
export const blocks = sqliteTable("blocks", {
  id: text("id").primaryKey(),
  blockerId: text("blocker_id").notNull().references(() => users.id),
  blockedUserId: text("blocked_user_id").notNull().references(() => users.id),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

// ユーザーが後から見返す質問。
export const bookmarks = sqliteTable("bookmarks", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  questionId: text("question_id").notNull().references(() => questions.id),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
}, (table) => [uniqueIndex("bookmarks_user_question_unique").on(table.userId, table.questionId)]);

// リポスト。フォロワーのタイムラインに投稿を流す。
// 1人が同じ投稿を複数回リポストできないようユニーク制約を付ける。
export const reposts = sqliteTable("reposts", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  questionId: text("question_id").notNull().references(() => questions.id),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
}, (table) => [uniqueIndex("reposts_user_question_unique").on(table.userId, table.questionId)]);

// Web Push（スマホのホーム/ロック画面への通知）の購読先。
// 1ユーザーが複数端末で購読できる。endpointは端末・ブラウザごとに一意。
export const pushSubscriptions = sqliteTable("push_subscriptions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

// レート制限の記録。IPアドレスやメールアドレスは平文で保存せず、
// SHA-256ハッシュ化したキーだけを残す。古い記録は判定時に掃除する。
export const rateLimitEvents = sqliteTable("rate_limit_events", {
  id: text("id").primaryKey(),
  bucket: text("bucket").notNull(),
  keyHash: text("key_hash").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
}, (table) => [index("rate_limit_events_bucket_key_created_idx").on(table.bucket, table.keyHash, table.createdAt)]);
