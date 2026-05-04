"use client";

import { AuthProvider } from "@/lib/AuthContext";

export default function ClientProvider({ children }: { children: React.ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>;
}
