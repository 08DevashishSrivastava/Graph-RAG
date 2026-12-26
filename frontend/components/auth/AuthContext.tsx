"use client";

import { createContext, useContext, useEffect, useState } from "react";

export interface NexusSession {
  email: string;
  mode: "supabase" | "guest";
  accessToken?: string;
}

interface AuthContextValue {
  session: NexusSession | null;
  ready: boolean;
  setSession: (next: NexusSession | null) => void;
  signOut: () => void;
}

const STORAGE_KEY = "nexusgraph_auth_session";

const AuthContext = createContext<AuthContextValue>({
  session: null,
  ready: false,
  setSession: () => {},
  signOut: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSessionState] = useState<NexusSession | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as NexusSession;
        if (parsed && typeof parsed.email === "string") {
          setSessionState(parsed);
        }
      }
    } catch {
      // ignore corrupted storage
    } finally {
      setReady(true);
    }
  }, []);

  function setSession(next: NexusSession | null) {
    setSessionState(next);
    try {
      if (next) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }

  function signOut() {
    setSession(null);
  }

  return (
    <AuthContext.Provider value={{ session, ready, setSession, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
