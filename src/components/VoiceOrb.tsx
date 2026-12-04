"use client";

import { useEffect, useRef } from "react";
import { Loader2, Mic, Square, Volume2 } from "lucide-react";

export type OrbState = "idle" | "listening" | "thinking" | "speaking";

interface VoiceOrbProps {
  state: OrbState;
  audioLevel: number;
  seconds?: number;
  disabled?: boolean;
  onClick: () => void;
}

export function VoiceOrb({
  state,
  audioLevel,
  seconds = 0,
  disabled,
  onClick,
}: VoiceOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const levelRef = useRef(audioLevel);
  levelRef.current = audioLevel;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    let phase = 0;

    const render = () => {
      const size = 220;
      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== size * dpr) {
        canvas.width = size * dpr;
        canvas.height = size * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const lvl = Math.min(1, Math.max(0, levelRef.current));
      phase += prefersReduced ? 0 : state === "thinking" ? 0.08 : 0.035;

      // Outer reactive acoustic rings
      const ringCount = state === "listening" || state === "speaking" ? 3 : 2;
      for (let i = 0; i < ringCount; i++) {
        const wave = prefersReduced ? 0 : Math.sin(phase + i * 1.4);
        const boost =
          state === "listening"
            ? lvl * 22
            : state === "speaking"
              ? (0.35 + lvl * 0.65) * 16
              : 4;
        const radius = 64 + i * 14 + wave * 3 + boost * ((i + 1) / ringCount);
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.strokeStyle =
          state === "listening"
            ? `rgba(190, 18, 60, ${0.24 - i * 0.06})`
            : state === "speaking"
              ? `rgba(43, 100, 51, ${0.26 - i * 0.06})`
              : state === "thinking"
                ? `rgba(40, 3, 15, ${0.22 - i * 0.05})`
                : `rgba(40, 3, 15, ${0.14 - i * 0.04})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Inner luminous gradient core
      const coreRadius =
        58 +
        (state === "listening"
          ? lvl * 8
          : state === "speaking"
            ? Math.sin(phase * 2) * 3 + lvl * 6
            : Math.sin(phase) * 2);

      const grad = ctx.createRadialGradient(
        cx - 14,
        cy - 18,
        8,
        cx,
        cy,
        coreRadius
      );

      if (state === "listening") {
        grad.addColorStop(0, "#FB7185");
        grad.addColorStop(0.55, "#BE123C");
        grad.addColorStop(1, "#881337");
      } else if (state === "speaking") {
        grad.addColorStop(0, "#68B471");
        grad.addColorStop(0.55, "#2B6433");
        grad.addColorStop(1, "#193F1E");
      } else if (state === "thinking") {
        grad.addColorStop(0, "#FBF582");
        grad.addColorStop(0.58, "#5A1830");
        grad.addColorStop(1, "#28030F");
      } else {
        grad.addColorStop(0, "#6E233E");
        grad.addColorStop(0.55, "#28030F");
        grad.addColorStop(1, "#160108");
      }

      ctx.beginPath();
      ctx.arc(cx, cy, coreRadius, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // Subtle thinking orbital arc
      if (state === "thinking") {
        ctx.beginPath();
        ctx.arc(cx, cy, coreRadius + 7, phase, phase + Math.PI * 0.85);
        ctx.strokeStyle = "rgba(40, 3, 15, 0.72)";
        ctx.lineWidth = 2.5;
        ctx.lineCap = "round";
        ctx.stroke();
      }

      if (!prefersReduced) {
        rafId = requestAnimationFrame(render);
      }
    };

    render();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [state]);

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label="Voice assistant trigger"
      className="relative mx-auto flex h-[220px] w-[220px] items-center justify-center rounded-full focus:outline-none disabled:opacity-70 cursor-pointer transition-transform active:scale-95"
    >
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 h-[220px] w-[220px]"
      />
      <div className="relative z-10 flex flex-col items-center justify-center text-white">
        {state === "thinking" ? (
          <Loader2 className="h-10 w-10 animate-spin" />
        ) : state === "listening" ? (
          <>
            <Square className="h-8 w-8 fill-current" />
            <span className="font-data mt-1.5 text-xs font-bold tracking-wider" dir="ltr">
              0:{String(seconds).padStart(2, "0")}
            </span>
          </>
        ) : state === "speaking" ? (
          <Volume2 className="h-10 w-10" />
        ) : (
          <Mic className="h-10 w-10" />
        )}
      </div>
    </button>
  );
}
