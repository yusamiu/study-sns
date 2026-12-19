export function formatRelativeTime(value: string | Date) {
  const timestamp = new Date(value).getTime();
  const now = Date.now();
  const elapsed = now - timestamp;
  if (!Number.isFinite(timestamp) || elapsed < 60_000) return "たった今";
  if (elapsed < 60 * 60_000) return `${Math.floor(elapsed / 60_000)}分前`;
  if (elapsed < 24 * 60 * 60_000) return `${Math.floor(elapsed / (60 * 60_000))}時間前`;

  // 1日以上は暦日で数える（昨日の投稿は「昨日」）
  const startOfDay = (time: number) => {
    const date = new Date(time);
    date.setHours(0, 0, 0, 0);
    return date.getTime();
  };
  const days = Math.round((startOfDay(now) - startOfDay(timestamp)) / (24 * 60 * 60_000));
  if (days === 1) return "昨日";
  if (days < 7) return `${days}日前`;
  return new Date(timestamp).toLocaleDateString("ja-JP", { year: "numeric", month: "short", day: "numeric" });
}
