"use client";

import { useEffect, useRef } from "react";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  amber: boolean;
  life: number;
}

/**
 * Noir smoke flow-field canvas.
 * Half-resolution soft upscale, 84% bone (#E9E2D3) / 16% amber (#E0A04A),
 * pointer injects tangential swirl inside a 240px radius and spawns amber particles.
 */
export function FloatingWebBg() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scale = 0.5;
    let w = Math.max(320, Math.floor(window.innerWidth * scale));
    let h = Math.max(240, Math.floor(window.innerHeight * scale));
    canvas.width = w;
    canvas.height = h;

    const count = Math.min(480, Math.max(220, Math.floor((w * h) / 1100)));
    const particles: Particle[] = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: 0,
      vy: 0,
      amber: Math.random() < 0.16,
      life: 0.4 + Math.random() * 0.6,
    }));

    let mx = -999;
    let my = -999;
    let mvx = 0;
    let mvy = 0;

    const onResize = () => {
      w = Math.max(320, Math.floor(window.innerWidth * scale));
      h = Math.max(240, Math.floor(window.innerHeight * scale));
      canvas.width = w;
      canvas.height = h;
    };

    const onMove = (e: MouseEvent) => {
      const nx = e.clientX * scale;
      const ny = e.clientY * scale;
      mvx = (nx - mx) * 0.35;
      mvy = (ny - my) * 0.35;
      mx = nx;
      my = ny;
      // Respawn a couple of amber particles at the cursor
      for (let i = 0; i < 2; i++) {
        const idx = Math.floor(Math.random() * particles.length);
        particles[idx].x = mx + (Math.random() - 0.5) * 14;
        particles[idx].y = my + (Math.random() - 0.5) * 14;
        particles[idx].amber = true;
        particles[idx].vx = mvx * 0.4;
        particles[idx].vy = mvy * 0.4;
      }
    };

    const flowAngle = (x: number, y: number, t: number) => {
      const s = 0.0045;
      const n1 = Math.sin(x * s + t * 0.28) * Math.cos(y * s * 0.9 - t * 0.21);
      const n2 = Math.sin((x + y) * s * 1.9 + t * 0.45) * 0.5;
      return (n1 + n2) * Math.PI * 1.5 - Math.PI / 2;
    };

    ctx.fillStyle = "#070605";
    ctx.fillRect(0, 0, w, h);

    let t = 0;
    let raf = 0;
    const draw = () => {
      t += 0.016;
      ctx.fillStyle = "rgba(7, 6, 5, 0.08)";
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = "lighter";
      ctx.lineWidth = 0.7;

      const swirlR = 120; // 240px in CSS space at 0.5 scale

      for (const p of particles) {
        const ox = p.x;
        const oy = p.y;

        const ang = flowAngle(p.x, p.y, t);
        p.vx += Math.cos(ang) * 0.09;
        p.vy += Math.sin(ang) * 0.09 - 0.035; // gentle upward drift

        const dx = p.x - mx;
        const dy = p.y - my;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && dist < swirlR) {
          const pull = (1 - dist / swirlR) * 0.42;
          // Tangential swirl + pointer drag
          p.vx += (-dy / dist) * pull + mvx * pull * 0.25;
          p.vy += (dx / dist) * pull + mvy * pull * 0.25;
        }

        p.vx *= 0.93;
        p.vy *= 0.93;
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < -10 || p.x > w + 10 || p.y < -10 || p.y > h + 10) {
          p.x = Math.random() * w;
          p.y = h + Math.random() * 10;
          p.vx = 0;
          p.vy = 0;
          p.amber = Math.random() < 0.16;
          continue;
        }

        ctx.strokeStyle = p.amber
          ? "rgba(224, 160, 74, 0.24)"
          : "rgba(233, 226, 211, 0.14)";
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }

      ctx.globalCompositeOperation = "source-over";
      mvx *= 0.85;
      mvy *= 0.85;

      if (!reduced) {
        raf = requestAnimationFrame(draw);
      }
    };

    window.addEventListener("resize", onResize);
    window.addEventListener("mousemove", onMove, { passive: true });
    draw();

    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full opacity-90"
    />
  );
}
