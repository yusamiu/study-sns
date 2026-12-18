import Link from "next/link";

export type ProfileQuestion = {
  id: string;
  title: string;
  subject: string | null;
  imageUrl: string | null;
  createdAt: string;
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
}: {
  questions: ProfileQuestion[];
}) {
  return (
    <div className="grid grid-cols-3 gap-[2px] border-t border-[var(--color-border)]">
      {questions.map((question) => (
        <Link
          key={question.id}
          href={`/questions/${question.id}`}
          className="relative aspect-square overflow-hidden bg-[var(--color-primary-light)]"
          aria-label={`${question.title}${question.subject ? `（${question.subject}）` : ""} ${formatDate(question.createdAt)}`}
        >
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
