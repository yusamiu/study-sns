import Link from "next/link";
import { Repeat2 } from "lucide-react";

export type ProfileQuestion = {
  id: string;
  title: string;
  subject: string | null;
  imageUrl: string | null;
  createdAt: string;
  timelineKey?: string;
  repostedBy?: { id: string; name: string } | null;
};

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("ja-JP", {
    year: "numeric",
    month: "numeric",
    day: "numeric",
  });
}

/** プロフィールの投稿タイル。科目と投稿日を重ねて表示する。 */
export default function ProfileQuestionGrid({
  questions,
  emptyTitle = "投稿はまだありません",
  emptyDescription,
  emptyActionHref,
  emptyActionLabel,
}: {
  questions: ProfileQuestion[];
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionHref?: string;
  emptyActionLabel?: string;
}) {
  if (questions.length === 0) {
    return (
      <div className="border-t border-[var(--color-border)] px-6 py-12 text-center">
        <p className="text-base font-semibold text-[#3a3a3a]">{emptyTitle}</p>
        {emptyDescription && (
          <p className="mx-auto mt-2 max-w-72 break-keep text-sm leading-6 text-[var(--color-text-secondary)]">
            {emptyDescription}
          </p>
        )}
        {emptyActionHref && emptyActionLabel && (
          <Link
            href={emptyActionHref}
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--color-primary)] px-5 text-sm font-semibold text-white"
          >
            {emptyActionLabel}
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-3 gap-[2px] border-t border-[var(--color-border)]">
      {questions.map((question) => (
        <Link
          key={question.timelineKey ?? question.id}
          href={`/questions/${question.id}`}
          className="relative aspect-square overflow-hidden bg-[var(--color-primary-light)]"
          aria-label={`${question.repostedBy ? "リポスト: " : ""}${question.title}${question.subject ? `（${question.subject}）` : ""} ${formatDate(question.createdAt)}`}
        >
          {question.repostedBy && (
            <span className="absolute left-1 top-1 z-10 inline-flex items-center gap-0.5 rounded-full bg-black/55 px-1.5 py-0.5 text-[9px] font-semibold leading-none text-white">
              <Repeat2 size={10} aria-hidden="true" />
              リポスト
            </span>
          )}
          {question.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={question.imageUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center p-1 pb-6 text-center text-[10px] text-[var(--color-primary)]">
              {question.title}
            </div>
          )}
          <span className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-black/55 to-transparent px-1 pb-1 pt-4 text-[9px] font-medium leading-none text-white">
            <span className="truncate">{question.subject ?? "科目なし"}</span>
            <span className="shrink-0">{formatDate(question.createdAt)}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}
