"use client";

import { useEffect, useRef } from "react";

export function CursorGlow() {
  const glowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let x = -500;
    let y = -500;
    let tx = -500;
    let ty = -500;
    let raf = 0;

    const onMove = (e: MouseEvent) => {
      tx = e.clientX;
      ty = e.clientY;
    };

    const tick = () => {
      x += (tx - x) * 0.1;
      y += (ty - y) * 0.1;
      if (glowRef.current) {
        glowRef.current.style.transform = `translate3d(${x - 240}px, ${y - 240}px, 0)`;
      }
      raf = requestAnimationFrame(tick);
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    tick();
    return () => {
      window.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div
      ref={glowRef}
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-0 size-[480px] rounded-full opacity-45"
      style={{
        background:
          "radial-gradient(circle, rgba(224,160,74,0.16) 0%, rgba(176,74,92,0.05) 42%, transparent 72%)",
        willChange: "transform",
      }}
    />
  );
}
