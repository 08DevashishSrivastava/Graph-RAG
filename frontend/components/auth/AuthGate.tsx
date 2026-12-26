"use client";

import { useState } from "react";
import { useAuth } from "./AuthContext";

export function LoginScreen({ onSuccess }: { onSuccess?: () => void }) {
  const { setSession } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) return;
    if (!supabaseUrl || !supabaseKey) {
      setStatus({
        kind: "err",
        text: "Supabase URL or key is missing in environment variables.",
      });
      return;
    }

    setLoading(true);
    setStatus(null);
    try {
      const endpoint =
        mode === "signin"
          ? `${supabaseUrl}/auth/v1/token?grant_type=password`
          : `${supabaseUrl}/auth/v1/signup`;

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: supabaseKey,
        },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await res.json();
      if (!res.ok) {
        const msg =
          data.error_description || data.msg || data.message || "Authentication failed.";
        if (mode === "signin" && String(msg).toLowerCase().includes("invalid login")) {
          setStatus({
            kind: "err",
            text: "Invalid login credentials. If this is your first time, switch to Create Account above.",
          });
        } else {
          setStatus({ kind: "err", text: msg });
        }
      } else if (mode === "signup") {
        const identities = data?.identities ?? data?.user?.identities;
        if (Array.isArray(identities) && identities.length === 0) {
          setStatus({
            kind: "err",
            text: "This email is already registered in Supabase. Switch to Sign In above.",
          });
        } else if (data.access_token) {
          setSession({
            email: email.trim(),
            mode: "supabase",
            accessToken: data.access_token,
          });
          onSuccess?.();
        } else {
          setStatus({
            kind: "ok",
            text: "Account created! Check your inbox (and Spam/Promotions) to confirm, then sign in.",
          });
        }
      } else {
        setSession({
          email: email.trim(),
          mode: "supabase",
          accessToken: data.access_token,
        });
        onSuccess?.();
      }
    } catch {
      setStatus({
        kind: "err",
        text: "Could not reach Supabase Auth endpoint.",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative z-10 min-h-screen w-full flex items-center justify-center px-5 py-12 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 size-[480px] rounded-full opacity-18 blur-3xl"
        style={{ background: "radial-gradient(circle, #E0A04A 0%, transparent 70%)" }}
      />

      <div className="relative z-10 w-full max-w-md border border-[rgba(233,226,211,0.16)] bg-[#0E0C0A]/92 p-7 sm:p-10 space-y-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="nr-label mb-2.5">NexusGraph AI</div>
            <h1 className="nr-serif font-light text-4xl sm:text-5xl leading-[0.95] text-[#E9E2D3]">
              {mode === "signin" ? (
                <>
                  Sign <span className="text-[#E0A04A]">In.</span>
                </>
              ) : (
                <>
                  Create <span className="text-[#E0A04A]">Account.</span>
                </>
              )}
            </h1>
            <p className="text-[11px] text-[#A8A196] mt-2.5 uppercase tracking-[0.2em]">
              Beyond Retrieval · Connected Intelligence
            </p>
          </div>
          <img
            src="/icon-192.png"
            alt="NexusGraph"
            className="size-11 border border-[#E0A04A]/50 object-cover shrink-0"
          />
        </div>

        <div className="grid grid-cols-2 border border-[rgba(233,226,211,0.18)]">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setStatus(null);
            }}
            className={`h-11 text-[10px] uppercase tracking-[0.24em] transition-colors ${
              mode === "signin"
                ? "bg-[#E9E2D3] text-[#070605]"
                : "text-[#A8A196] hover:text-[#E9E2D3]"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setStatus(null);
            }}
            className={`h-11 border-l border-[rgba(233,226,211,0.18)] text-[10px] uppercase tracking-[0.24em] transition-colors ${
              mode === "signup"
                ? "bg-[#E9E2D3] text-[#070605]"
                : "text-[#A8A196] hover:text-[#E9E2D3]"
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block nr-label mb-2">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
              className="w-full h-12 border border-[rgba(233,226,211,0.18)] bg-[#070605] px-4 text-sm text-[#E9E2D3] placeholder:text-[#A8A196]/40 outline-none focus:border-[#E0A04A]"
              required
            />
          </div>
          <div>
            <label className="block nr-label mb-2">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              minLength={6}
              className="w-full h-12 border border-[rgba(233,226,211,0.18)] bg-[#070605] px-4 text-sm text-[#E9E2D3] placeholder:text-[#A8A196]/40 outline-none focus:border-[#E0A04A]"
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full nr-btn nr-btn-primary disabled:opacity-50"
          >
            {loading
              ? mode === "signin"
                ? "Authenticating..."
                : "Creating..."
              : mode === "signin"
              ? "Enter Workbench"
              : "Register Account"}
          </button>
        </form>

        {status && (
          <div
            className={`border px-4 py-3 text-[11px] font-mono leading-relaxed ${
              status.kind === "ok"
                ? "border-[#9DB5A6]/50 bg-[#070605] text-[#9DB5A6]"
                : "border-[#E0A04A]/40 bg-[#070605] text-[#E0A04A]"
            }`}
          >
            {status.text}
          </div>
        )}

        <div className="pt-3 border-t border-[rgba(233,226,211,0.12)] flex items-center justify-between gap-3">
          <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#A8A196]">
            Supabase Auth
          </span>
          <button
            type="button"
            onClick={() => {
              setSession({ email: "guest@demo.local", mode: "guest" });
              onSuccess?.();
            }}
            className="text-[10px] uppercase tracking-[0.22em] text-[#E0A04A] hover:text-[#E9E2D3] transition-colors"
          >
            Guest Demo →
          </button>
        </div>
      </div>
    </div>
  );
}
