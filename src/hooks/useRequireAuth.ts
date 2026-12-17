"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Me = {
  id: string;
  name: string;
  email: string;
  bio?: string | null;
  avatarUrl?: string | null;
};

export function useRequireAuth() {
  const [user, setUser] = useState<Me | null>(null);
  const [checking, setChecking] = useState(true);
  const router = useRouter();

  useEffect(() => {
    fetch("/api/me")
      .then((res) => {
        if (!res.ok) {
          router.replace("/login");
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (data) setUser(data);
        setChecking(false);
      });
  }, []);

  return { user, checking };
}