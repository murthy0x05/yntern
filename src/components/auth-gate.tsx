"use client";

import type { ReactNode } from "react";
import { PageMessage } from "@/components/page-message";
import { useAuth } from "@/lib/hooks/useAuth";

export function AuthGate({ children }: { children: ReactNode }): ReactNode {
  const { user, loading } = useAuth();

  if (loading) return null;
  if (!user) {
    return (
      <PageMessage
        link={{ href: "/login", label: "Go to Login" }}
        text="Log in to continue."
      />
    );
  }
  return children;
}
