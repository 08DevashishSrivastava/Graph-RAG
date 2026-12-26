"use client";

import { useRouter } from "next/navigation";
import { LoginScreen } from "@/components/auth/AuthGate";

export default function LoginPage() {
  const router = useRouter();
  return <LoginScreen onSuccess={() => router.push("/")} />;
}
