"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallAppButton({ compact = false }: { compact?: boolean }) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed || !deferred) return null;

  return (
    <button
      type="button"
      onClick={async () => {
        await deferred.prompt();
        const choice = await deferred.userChoice;
        if (choice.outcome === "accepted") {
          setDeferred(null);
        }
      }}
      className={
        compact
          ? "h-9 px-3 border border-[#E0A04A] text-[#E0A04A] text-[10px] uppercase tracking-[0.2em] flex items-center gap-1.5 hover:bg-[#E0A04A] hover:text-[#070605] transition-colors"
          : "w-full h-10 border border-[#E0A04A] text-[#E0A04A] text-[10px] uppercase tracking-[0.24em] flex items-center justify-center gap-2 hover:bg-[#E0A04A] hover:text-[#070605] transition-colors"
      }
    >
      <Download className="size-3.5" />
      <span>Install App</span>
    </button>
  );
}
