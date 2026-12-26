"use client";

import { useEffect, useRef } from "react";

interface Node3D {
  x: number;
  y: number;
  z: number;
  r: number;
  amber: boolean;
}

export function Hero3DGraph() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const nodes: Node3D[] = [];
    const count = 36;
    for (let i = 0; i < count; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const radius = 112;
      nodes.push({
        x: radius * Math.sin(phi) * Math.cos(theta),
        y: radius * Math.cos(phi),
        z: radius * Math.sin(phi) * Math.sin(theta),
        r: i % 5 === 0 ? 3.8 : 2.1,
        amber: i % 5 === 0,
      });
    }

    let angle = 0;
    let raf = 0;

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const cosY = Math.cos(angle);
      const sinY = Math.sin(angle);
      const cosX = Math.cos(angle * 0.35);
      const sinX = Math.sin(angle * 0.35);

      const projected = nodes.map((n) => {
        const x1 = n.x * cosY - n.z * sinY;
        const z1 = n.x * sinY + n.z * cosY;
        const y2 = n.y * cosX - z1 * sinX;
        const z2 = n.y * sinX + z1 * cosX;
        const scale = 320 / (320 + z2);
        return {
          px: w / 2 + x1 * scale,
          py: h / 2 + y2 * scale,
          z: z2,
          r: n.r * scale,
          amber: n.amber,
        };
      });

      // Faint hairline edges in bone & amber
      for (let i = 0; i < projected.length; i++) {
        for (let j = i + 1; j < projected.length; j++) {
          const a = projected[i];
          const b = projected[j];
          const dist = Math.hypot(a.px - b.px, a.py - b.py);
          if (dist < 80) {
            const alpha = (1 - dist / 80) * 0.32;
            ctx.strokeStyle =
              a.amber || b.amber
                ? `rgba(224, 160, 74, ${alpha.toFixed(3)})`
                : `rgba(233, 226, 211, ${(alpha * 0.7).toFixed(3)})`;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(a.px, a.py);
            ctx.lineTo(b.px, b.py);
            ctx.stroke();
          }
        }
      }

      projected
        .sort((a, b) => b.z - a.z)
        .forEach((p) => {
          ctx.beginPath();
          ctx.arc(p.px, p.py, p.r, 0, Math.PI * 2);
          ctx.fillStyle = p.amber ? "#E0A04A" : "#E9E2D3";
          ctx.fill();
        });

      angle += 0.004;
      raf = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="relative flex items-center justify-center w-full h-[240px] sm:h-[300px] border border-[rgba(233,226,211,0.14)] bg-[#0E0C0A]/80 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at center, rgba(224,160,74,0.14) 0%, rgba(157,181,166,0.05) 45%, transparent 72%)",
        }}
      />
      <canvas ref={canvasRef} width={360} height={300} className="relative z-10 w-full max-w-[360px] h-full object-contain" />
      <div className="absolute bottom-2.5 left-2.5 text-[9px] sm:text-[10px] font-mono uppercase tracking-[0.2em] sm:tracking-[0.26em] text-[#E0A04A] border border-[rgba(233,226,211,0.14)] bg-[#070605]/85 px-2 py-1">
        Graph Topology · Live
      </div>
    </div>
  );
}
