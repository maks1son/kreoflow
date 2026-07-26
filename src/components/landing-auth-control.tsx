"use client";

import Link from "next/link";
import { ArrowUpRight, LogOut } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";

export function LandingAuthControl() {
  const { configured, loading, user, signOut } = useAuth();

  if (configured && loading) {
    return (
      <span className="kfn-account-loading" aria-label="Проверяем вход">
        <i aria-hidden="true" />
      </span>
    );
  }

  if (user?.email) {
    return (
      <div className="kfn-account">
        <Link
          href="/studio"
          prefetch={false}
          className="kfn-account__email"
          title={user.email}
        >
          <i aria-hidden="true" />
          <span>{user.email}</span>
        </Link>
        <button
          type="button"
          onClick={() => void signOut()}
          className="kfn-account__logout"
          aria-label="Выйти из аккаунта"
        >
          <LogOut aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <Link href="/login" prefetch={false} className="kfn-header-link">
      Войти
      <ArrowUpRight aria-hidden="true" />
    </Link>
  );
}
