type D1Database = import("drizzle-orm/d1").AnyD1Database;

interface CloudflareEnv {
  DB: D1Database;
  SESSION_SECRET: string;
}
