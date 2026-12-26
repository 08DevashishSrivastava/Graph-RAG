"use client";

import { useState } from "react";
import Link from "next/link";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setLoading(true);
    setStatus(null);
    try {
      const res = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
        },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(data.error_description || data.msg || "Authentication failed.");
      } else {
        setStatus("Signed in successfully via Supabase Auth.");
      }
    } catch {
      setStatus("Could not reach Supabase Auth endpoint.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-16 relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 size-[520px] rounded-full opacity-15 blur-3xl"
        style={{ background: "radial-gradient(circle, #E0A04A 0%, transparent 70%)" }}
      />

      <div className="relative z-10 w-full max-w-md border border-[rgba(233,226,211,0.14)] bg-[#0E0C0A]/90 p-10 space-y-8">
        <div>
          <div className="nr-label mb-3">09 · Private Access</div>
          <h1 className="nr-serif font-light text-5xl leading-[0.95] text-[#E9E2D3]">
            Sign <span className="text-[#E0A04A]">In.</span>
          </h1>
          <p className="text-xs text-[#A8A196] mt-3 uppercase tracking-[0.2em]">
            Supabase Authentication
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="block nr-label mb-2">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="researcher@domain.com"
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
              className="w-full h-12 border border-[rgba(233,226,211,0.18)] bg-[#070605] px-4 text-sm text-[#E9E2D3] placeholder:text-[#A8A196]/40 outline-none focus:border-[#E0A04A]"
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full nr-btn nr-btn-primary disabled:opacity-50"
          >
            {loading ? "Authenticating..." : "Enter Workbench"}
          </button>
        </form>

        {status && (
          <div className="border border-[#E0A04A]/40 bg-[#070605] px-4 py-3 text-[11px] font-mono text-[#E0A04A]">
            {status}
          </div>
        )}

        <div className="pt-2 border-t border-[rgba(233,226,211,0.1)] text-center">
          <Link
            href="/"
            className="text-[11px] uppercase tracking-[0.26em] text-[#A8A196] hover:text-[#E9E2D3]"
          >
            ← Return to Overview
          </Link>
        </div>
      </div>
    </div>
  );
}
