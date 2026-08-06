import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

// ユーザーテーブル
export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});
// 質問投稿テーブル
export const questions = sqliteTable("questions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  title: text("title").notNull(),
  body: text("body").notNull(),
  imageUrl: text("image_url"),
  subject: text("subject"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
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