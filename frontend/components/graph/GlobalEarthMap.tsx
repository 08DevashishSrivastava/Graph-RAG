"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { apiGet, apiPost } from "@/lib/api";

export interface GeoPin {
  name: string;
  lat: number;
  lon: number;
  type?: string;
  isLiveUser?: boolean;
}

const KNOWN_LOCATIONS: Record<string, [number, number]> = {
  // Locations in the NexusGraph corpus
  london: [51.5072, -0.1276],
  "united kingdom": [54.0, -2.5],
  uk: [54.0, -2.5],
  england: [52.3555, -1.1743],
  "globe theatre": [51.5081, -0.0972],
  "stratford-upon-avon": [52.1917, -1.7083],
  california: [36.7783, -119.4179],
  hawthorne: [33.9164, -118.3526],
  "south africa": [-30.5595, 22.9375],
  pretoria: [-25.7479, 28.2293],
  "north america": [40.0, -100.0],
  germany: [51.1657, 10.4515],
  ulm: [48.4011, 9.9876],
  "new jersey": [40.0583, -74.4057],
  princeton: [40.3573, -74.6672],
  "princeton university": [40.3431, -74.6551],
  agra: [27.1767, 78.0081],
  "taj mahal": [27.1751, 78.0421],
  india: [20.5937, 78.9629],
  mit: [42.3601, -71.0942],
  "uc berkeley": [37.8719, -122.2585],
  "university of pennsylvania": [39.9522, -75.1932],
  "university college london": [51.5246, -0.134],
  // Major global cities & countries
  "new york": [40.7128, -74.006],
  "united states": [39.8283, -98.5795],
  usa: [39.8283, -98.5795],
  paris: [48.8566, 2.3522],
  france: [46.2276, 2.2137],
  tokyo: [35.6762, 139.6503],
  japan: [36.2048, 138.2529],
  china: [35.8617, 104.1954],
  beijing: [39.9042, 116.4074],
  delhi: [28.6139, 77.209],
  mumbai: [19.076, 72.8777],
  bangalore: [12.9716, 77.5946],
  singapore: [1.3521, 103.8198],
  dubai: [25.2048, 55.2708],
  sydney: [-33.8688, 151.2093],
  australia: [-25.2744, 133.7751],
  canada: [56.1304, -106.3468],
  toronto: [43.6532, -79.3832],
  brazil: [-14.235, -51.9253],
  russia: [61.524, 105.3188],
  rome: [41.9028, 12.4964],
  italy: [41.8719, 12.5674],
  spain: [40.4637, -3.7492],
  switzerland: [46.8182, 8.2275],
  egypt: [26.8206, 30.8025],
};

const CONTINENTS: [number, number][][] = [
  [
    [70, -162], [68, -135], [60, -110], [50, -65], [40, -72], [25, -80],
    [20, -96], [10, -84], [18, -105], [32, -117], [48, -125], [60, -145], [70, -162],
  ],
  [
    [10, -75], [5, -52], [-8, -35], [-23, -43], [-38, -58], [-54, -68],
    [-40, -74], [-18, -71], [-5, -81], [10, -75],
  ],
  [
    [36, -9], [44, -9], [50, 2], [58, 5], [68, 16], [66, 30], [55, 38],
    [45, 28], [41, 18], [42, 6], [36, -9],
  ],
  [
    [35, -6], [33, 12], [31, 32], [12, 43], [-10, 40], [-34, 22], [-30, 16],
    [-12, 13], [5, 8], [15, -16], [35, -6],
  ],
  [
    [42, 28], [55, 42], [68, 60], [72, 110], [64, 165], [50, 140], [36, 138],
    [22, 114], [10, 105], [8, 77], [22, 68], [26, 52], [36, 36], [42, 28],
  ],
  [
    [-12, 130], [-14, 142], [-26, 153], [-37, 148], [-34, 116], [-22, 114], [-12, 130],
  ],
];

export function extractGeoPins(
  entities: { name: string; type?: string }[],
  extraText?: string
): GeoPin[] {
  const seen = new Set<string>();
  const pins: GeoPin[] = [];

  for (const e of entities) {
    const key = e.name.trim().toLowerCase();
    const coords = KNOWN_LOCATIONS[key];
    if (coords && !seen.has(key)) {
      seen.add(key);
      pins.push({ name: e.name, lat: coords[0], lon: coords[1], type: e.type || "LOCATION" });
    }
  }

  if (extraText) {
    const lower = extraText.toLowerCase();
    for (const [key, coords] of Object.entries(KNOWN_LOCATIONS)) {
      if (key.length <= 2) continue;
      if (!seen.has(key) && lower.includes(key)) {
        seen.add(key);
        const pretty = key.replace(/\b\w/g, (c) => c.toUpperCase());
        pins.push({ name: pretty, lat: coords[0], lon: coords[1], type: "LOCATION" });
      }
    }
  }

  return pins;
}

function latLonToVec3(lat: number, lon: number): [number, number, number] {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((lon + 180) * Math.PI) / 180;
  return [
    -Math.sin(phi) * Math.cos(theta),
    Math.cos(phi),
    Math.sin(phi) * Math.sin(theta),
  ];
}

interface GlobalEarthMapProps {
  entities: { name: string; type?: string }[];
  extraText?: string;
  height?: number;
  title?: string;
}

export function GlobalEarthMap({
  entities,
  extraText,
  height = 360,
  title = "Global Earth Projection",
}: GlobalEarthMapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const entityPins = useMemo(() => extractGeoPins(entities, extraText), [entities, extraText]);
  const [userPin, setUserPin] = useState<GeoPin | null>(null);
  const [locStatus, setLocStatus] = useState<{ kind: "ok" | "warn" | "err"; text: string } | null>(
    null
  );
  const [locating, setLocating] = useState(false);
  const [selected, setSelected] = useState<GeoPin | null>(null);

  const pins = useMemo(() => {
    return userPin ? [userPin, ...entityPins] : entityPins;
  }, [userPin, entityPins]);

  const rotRef = useRef({ lon: -20, lat: 24, dragging: false, lastX: 0, lastY: 0 });

  // Load most recent saved user location from Supabase (if table exists)
  useEffect(() => {
    apiGet<{ locations?: { label?: string; latitude?: number; longitude?: number }[] }>(
      "/locations?limit=1"
    )
      .then((res) => {
        const first = res.locations?.[0];
        if (first && typeof first.latitude === "number" && typeof first.longitude === "number") {
          setUserPin({
            name: first.label || "YOU (SAVED)",
            lat: first.latitude,
            lon: first.longitude,
            type: "USER",
            isLiveUser: true,
          });
        }
      })
      .catch(() => {
        // silent when offline or table not yet created
      });
  }, []);

  useEffect(() => {
    if (pins.length > 0) {
      rotRef.current.lon = -pins[0].lon;
      rotRef.current.lat = Math.max(-55, Math.min(55, pins[0].lat));
      setSelected(pins[0]);
    } else {
      setSelected(null);
    }
  }, [pins]);

  function handleShareLocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocStatus({ kind: "err", text: "Geolocation is not supported by this browser." });
      return;
    }
    setLocating(true);
    setLocStatus(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        const pin: GeoPin = {
          name: "YOU (LIVE)",
          lat: latitude,
          lon: longitude,
          type: "USER",
          isLiveUser: true,
        };
        setUserPin(pin);
        rotRef.current.lon = -longitude;
        rotRef.current.lat = Math.max(-55, Math.min(55, latitude));
        setSelected(pin);

        try {
          const res = await apiPost<{ saved?: boolean; reason?: string; message?: string }>(
            "/locations",
            {
              label: "YOU (LIVE)",
              latitude,
              longitude,
              accuracy_m: Math.round(accuracy),
              query_context: (extraText || "").slice(0, 300) || null,
            }
          );
          if (res.saved) {
            setLocStatus({
              kind: "ok",
              text: `Live location (${latitude.toFixed(3)}°, ${longitude.toFixed(3)}°) saved to Supabase.`,
            });
          } else {
            setLocStatus({
              kind: "warn",
              text:
                res.message ||
                "Live pin plotted locally. Run docs/SUPABASE_SCHEMA.sql in Supabase to persist.",
            });
          }
        } catch (err) {
          setLocStatus({
            kind: "warn",
            text: `Live pin plotted locally. Supabase save error: ${
              err instanceof Error ? err.message : "unreachable"
            }`,
          });
        } finally {
          setLocating(false);
        }
      },
      (err) => {
        setLocStatus({ kind: "err", text: `Location denied: ${err.message}` });
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let pulse = 0;

    const project = (lat: number, lon: number, cx: number, cy: number, r: number) => {
      const [x0, y0, z0] = latLonToVec3(lat, lon);
      const ry = (rotRef.current.lon * Math.PI) / 180;
      const rx = (rotRef.current.lat * Math.PI) / 180;
      const x1 = x0 * Math.cos(ry) + z0 * Math.sin(ry);
      const z1 = -x0 * Math.sin(ry) + z0 * Math.cos(ry);
      const y2 = y0 * Math.cos(rx) - z1 * Math.sin(rx);
      const z2 = y0 * Math.sin(rx) + z1 * Math.cos(rx);
      return { x: cx + x1 * r, y: cy - y2 * r, z: z2 };
    };

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      const r = Math.min(w, h) * 0.4;

      if (!rotRef.current.dragging) {
        rotRef.current.lon += 0.14;
      }
      pulse += 0.045;

      ctx.clearRect(0, 0, w, h);

      const halo = ctx.createRadialGradient(cx, cy, r * 0.85, cx, cy, r * 1.24);
      halo.addColorStop(0, "rgba(224, 160, 74, 0.14)");
      halo.addColorStop(0.55, "rgba(157, 181, 166, 0.06)");
      halo.addColorStop(1, "rgba(7, 6, 5, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.24, 0, Math.PI * 2);
      ctx.fill();

      const body = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
      body.addColorStop(0, "#171411");
      body.addColorStop(1, "#070605");
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(233, 226, 211, 0.24)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.strokeStyle = "rgba(233, 226, 211, 0.08)";
      ctx.lineWidth = 0.7;
      for (let lat = -60; lat <= 60; lat += 30) {
        ctx.beginPath();
        let started = false;
        for (let lon = -180; lon <= 180; lon += 6) {
          const p = project(lat, lon, cx, cy, r);
          if (p.z > 0) {
            if (!started) {
              ctx.moveTo(p.x, p.y);
              started = true;
            } else ctx.lineTo(p.x, p.y);
          } else started = false;
        }
        ctx.stroke();
      }
      for (let lon = -180; lon < 180; lon += 30) {
        ctx.beginPath();
        let started = false;
        for (let lat = -90; lat <= 90; lat += 6) {
          const p = project(lat, lon, cx, cy, r);
          if (p.z > 0) {
            if (!started) {
              ctx.moveTo(p.x, p.y);
              started = true;
            } else ctx.lineTo(p.x, p.y);
          } else started = false;
        }
        ctx.stroke();
      }

      ctx.strokeStyle = "rgba(157, 181, 166, 0.45)";
      ctx.fillStyle = "rgba(157, 181, 166, 0.08)";
      ctx.lineWidth = 1;
      for (const poly of CONTINENTS) {
        ctx.beginPath();
        let started = false;
        for (const [lat, lon] of poly) {
          const p = project(lat, lon, cx, cy, r);
          if (p.z > -0.05) {
            if (!started) {
              ctx.moveTo(p.x, p.y);
              started = true;
            } else ctx.lineTo(p.x, p.y);
          }
        }
        if (started) {
          ctx.stroke();
          ctx.fill();
        }
      }

      if (pins.length >= 2) {
        ctx.strokeStyle = "rgba(224, 160, 74, 0.42)";
        ctx.lineWidth = 1.1;
        ctx.setLineDash([4, 4]);
        for (let i = 0; i < pins.length - 1; i++) {
          const a = project(pins[i].lat, pins[i].lon, cx, cy, r);
          const b = project(pins[i + 1].lat, pins[i + 1].lon, cx, cy, r);
          if (a.z > 0 && b.z > 0) {
            const mx = (a.x + b.x) / 2;
            const my = (a.y + b.y) / 2 - 22;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.quadraticCurveTo(mx, my, b.x, b.y);
            ctx.stroke();
          }
        }
        ctx.setLineDash([]);
      }

      const drawnLabels: { x: number; y: number }[] = [];
      for (const pin of pins) {
        const p = project(pin.lat, pin.lon, cx, cy, r);
        if (p.z <= 0) continue;

        const ringR = 5 + ((Math.sin(pulse) + 1) / 2) * 8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = pin.isLiveUser
          ? "rgba(176, 74, 92, 0.75)"
          : "rgba(224, 160, 74, 0.55)";
        ctx.lineWidth = pin.isLiveUser ? 1.5 : 1;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(p.x, p.y, pin.isLiveUser ? 4.4 : 3.6, 0, Math.PI * 2);
        ctx.fillStyle = pin.isLiveUser ? "#B04A5C" : "#E0A04A";
        ctx.fill();

        const tooClose = drawnLabels.some(
          (l) => Math.abs(l.x - p.x) < 70 && Math.abs(l.y - p.y) < 14
        );
        if (!tooClose || pin.isLiveUser || selected?.name === pin.name) {
          drawnLabels.push({ x: p.x, y: p.y });
          ctx.font = '10px "JetBrains Mono", monospace';
          ctx.fillStyle = "#E9E2D3";
          ctx.fillText(pin.name.toUpperCase(), p.x + 8, p.y + 3);
        }
      }

      raf = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(raf);
  }, [pins]);

  return (
    <div className="border border-[rgba(233,226,211,0.14)] bg-[#0E0C0A] flex flex-col">
      <div className="px-5 py-3 border-b border-[rgba(233,226,211,0.14)] flex flex-wrap items-center justify-between gap-2">
        <span className="nr-label">{title}</span>
        <button
          type="button"
          disabled={locating}
          onClick={handleShareLocation}
          className="text-[10px] font-mono uppercase tracking-[0.18em] border border-[#E0A04A] text-[#E0A04A] px-2.5 py-1 hover:bg-[#E0A04A] hover:text-[#070605] transition-colors disabled:opacity-50"
        >
          {locating ? "Locating..." : "Share Live Location"}
        </button>
      </div>

      {locStatus && (
        <div
          className={`px-5 py-2 border-b border-[rgba(233,226,211,0.12)] text-[10px] font-mono ${
            locStatus.kind === "ok"
              ? "text-[#9DB5A6] bg-[#070605]"
              : locStatus.kind === "warn"
              ? "text-[#E0A04A] bg-[#070605]"
              : "text-[#B04A5C] bg-[#070605]"
          }`}
        >
          {locStatus.text}
        </div>
      )}

      <div className="relative flex items-center justify-center bg-[#070605] overflow-hidden">
        <canvas
          ref={canvasRef}
          width={520}
          height={height}
          className="w-full max-w-full cursor-grab active:cursor-grabbing aspect-[4/3] sm:aspect-auto"
          style={{ maxHeight: height }}
          onPointerDown={(e) => {
            rotRef.current.dragging = true;
            rotRef.current.lastX = e.clientX;
            rotRef.current.lastY = e.clientY;
          }}
          onPointerMove={(e) => {
            if (!rotRef.current.dragging) return;
            const dx = e.clientX - rotRef.current.lastX;
            const dy = e.clientY - rotRef.current.lastY;
            rotRef.current.lon += dx * 0.45;
            rotRef.current.lat = Math.max(-70, Math.min(70, rotRef.current.lat + dy * 0.35));
            rotRef.current.lastX = e.clientX;
            rotRef.current.lastY = e.clientY;
          }}
          onPointerUp={() => {
            rotRef.current.dragging = false;
          }}
          onPointerLeave={() => {
            rotRef.current.dragging = false;
          }}
        />
      </div>

      {pins.length > 0 ? (
        <div className="border-t border-[rgba(233,226,211,0.14)] px-5 py-3 flex flex-wrap items-center gap-2 bg-[#0E0C0A]">
          {pins.map((pin) => {
            const active = selected?.name === pin.name;
            return (
              <button
                key={`${pin.name}-${pin.isLiveUser ? "u" : "e"}`}
                type="button"
                onClick={() => {
                  rotRef.current.lon = -pin.lon;
                  rotRef.current.lat = Math.max(-55, Math.min(55, pin.lat));
                  setSelected(pin);
                }}
                className={`text-[10px] font-mono uppercase tracking-[0.14em] border px-2.5 py-1 transition-colors ${
                  active
                    ? pin.isLiveUser
                      ? "border-[#B04A5C] bg-[#B04A5C] text-[#E9E2D3]"
                      : "border-[#E0A04A] bg-[#E0A04A] text-[#070605]"
                    : "border-[rgba(233,226,211,0.16)] text-[#E9E2D3] hover:border-[#E0A04A]"
                }`}
              >
                {pin.name} ({pin.lat.toFixed(1)}°, {pin.lon.toFixed(1)}°)
              </button>
            );
          })}
        </div>
      ) : (
        <div className="border-t border-[rgba(233,226,211,0.14)] px-5 py-3 text-[10px] font-mono uppercase tracking-[0.18em] text-[#A8A196]">
          Click &ldquo;Share Live Location&rdquo; above or ask about a global place to plot pins.
        </div>
      )}
    </div>
  );
}
