"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * ログイン済みのユーザーがログイン／登録画面を開いたらホームへ戻す。
 * 確認中は checking=true を返し、フォームのちらつきを防ぐ。
 */
export function useRedirectIfAuthenticated() {
  const [checking, setChecking] = useState(true);
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    fetch("/api/me")
      .then((res) => {
        if (cancelled) return;
        if (res.ok) {
          router.replace("/");
        } else {
          setChecking(false);
        }
      })
      .catch(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  return { checking };
}
