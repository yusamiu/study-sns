"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Eye, Heart } from "lucide-react";
import Avatar from "@/components/Avatar";

type SuggestedUser = { id: string; name: string; avatarUrl: string | null; bio: string | null; followerCount: number };
type PopularQuestion = { id: string; title: string; subject: string | null; viewCount: number; likeCount: number; authorName: string };

export default function Recommendations({ compact = false }: { compact?: boolean }) {
  const [users, setUsers] = useState<SuggestedUser[]>([]);
  const [questions, setQuestions] = useState<PopularQuestion[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch("/api/recommendations")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setUsers(data.suggestedUsers ?? []);
          setQuestions(data.popularQuestions ?? []);
        }
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  if (!loaded || (users.length === 0 && questions.length === 0)) return null;

  return (
    <div className="space-y-6">
      {users.length > 0 && (
        <section aria-label="おすすめユーザー">
          <h2 className="text-base font-bold">おすすめユーザー</h2>
          <div className="mt-2">
            {users.map((user) => (
              <Link key={user.id} href={`/users/${user.id}`} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-[var(--color-primary-light)]">
                <Avatar src={user.avatarUrl} name={user.name} className="h-10 w-10" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{user.name}</span>
                  <span className="block truncate text-xs text-[var(--color-text-secondary)]">
                    {user.bio || `フォロワー${user.followerCount}人`}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
      {questions.length > 0 && (
        <section aria-label="人気の質問">
          <h2 className="text-base font-bold">人気の質問</h2>
          <div className="mt-2">
            {questions.map((q) => (
              <Link key={q.id} href={`/questions/${q.id}`} className="block rounded-xl px-2 py-2 hover:bg-[var(--color-primary-light)]">
                <span className="block truncate text-sm font-semibold">{q.title}</span>
                <span className="mt-0.5 flex items-center gap-3 text-xs text-[var(--color-text-secondary)]">
                  {q.subject && <span>{q.subject}</span>}
                  <span className="flex items-center gap-1"><Eye size={13} />{q.viewCount}</span>
                  <span className="flex items-center gap-1"><Heart size={13} />{q.likeCount}</span>
                  {!compact && <span className="truncate">{q.authorName}</span>}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
