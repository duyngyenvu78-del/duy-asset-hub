import React, { useEffect, useRef } from "react";

interface BalancedSpaceStar {
  x: number;
  y: number;
  depth: number;
  radius: number;
  alpha: number;
  twinkleSpeed: number;
  phase: number;
  driftX: number;
  driftY: number;
  isSparkle: boolean;
}

export const Starfield3DBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);

    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;

    // Mật độ vừa phải (180 trên màn hình lớn) để phủ đều không bị chỗ trống lớn
    const totalStars = w < 768 ? 105 : 180;
    const cols = 15;
    const rows = 12;

    const stars: BalancedSpaceStar[] = Array.from({ length: totalStars }, (_, idx) => {
      const cellCol = idx % cols;
      const cellRow = Math.floor(idx / cols) % rows;
      const jitterX = (Math.random() - 0.5) * (0.92 / cols);
      const jitterY = (Math.random() - 0.5) * (0.92 / rows);
      const nx = Math.min(1.04, Math.max(-0.04, (cellCol + 0.5) / cols + jitterX));
      const ny = Math.min(1.04, Math.max(-0.04, (cellRow + 0.5) / rows + jitterY));

      const depth = 0.25 + Math.pow(Math.random(), 1.25) * 0.75;
      const isSparkle = idx % 14 === 0 && depth > 0.62;

      return {
        x: nx * Math.max(w, 1280),
        y: ny * Math.max(h, 800),
        depth,
        radius: isSparkle ? 1.85 : 0.7 + depth * 1.15,
        alpha: (0.32 + depth * 0.46) * (0.78 + Math.random() * 0.22),
        twinkleSpeed: 0.001 + Math.random() * 0.0016,
        phase: Math.random() * Math.PI * 2,
        driftX: (Math.random() - 0.5) * 0.05 * (0.4 + depth * 0.6),
        driftY: (Math.random() - 0.5) * 0.035 * (0.4 + depth * 0.6),
        isSparkle,
      };
    });

    const drawSparkle = (cx: number, cy: number, r: number, alpha: number) => {
      const ray = r * 3.0;
      const pinch = r * 0.45;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy - ray);
      ctx.quadraticCurveTo(cx + pinch, cy - pinch, cx + ray, cy);
      ctx.quadraticCurveTo(cx + pinch, cy + pinch, cx, cy + ray);
      ctx.quadraticCurveTo(cx - pinch, cy + pinch, cx - ray, cy);
      ctx.quadraticCurveTo(cx - pinch, cy - pinch, cx, cy - ray);
      ctx.closePath();
      ctx.fillStyle = `rgba(241, 245, 249, ${alpha.toFixed(3)})`;
      ctx.fill();
      ctx.restore();
    };

    const onResize = () => {
      if (!canvas) return;
      const prevW = Math.max(w, 1);
      const prevH = Math.max(h, 1);
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
      for (const s of stars) {
        s.x = (s.x / prevW) * w;
        s.y = (s.y / prevH) * h;
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      targetX = (e.clientX / Math.max(w, 1) - 0.5) * 24;
      targetY = (e.clientY / Math.max(h, 1) - 0.5) * 18;
    };

    window.addEventListener("resize", onResize);
    window.addEventListener("mousemove", onMouseMove, { passive: true });

    const draw = (time: number) => {
      ctx.clearRect(0, 0, w, h);

      curX += (targetX - curX) * 0.04;
      curY += (targetY - curY) * 0.04;

      for (const s of stars) {
        s.x += s.driftX;
        s.y += s.driftY;

        if (s.x < -24) s.x = w + 24;
        if (s.x > w + 24) s.x = -24;
        if (s.y < -24) s.y = h + 24;
        if (s.y > h + 24) s.y = -24;

        const px = s.x + curX * (0.22 + s.depth * 1.0);
        const py = s.y + curY * (0.22 + s.depth * 1.0);

        const twinkle = 0.58 + 0.42 * Math.sin(s.phase + time * s.twinkleSpeed);
        const currentAlpha = Math.min(0.86, s.alpha * (0.48 + twinkle * 0.52));
        const currentRadius = s.radius * (0.86 + twinkle * 0.18);

        if (s.isSparkle) {
          drawSparkle(px, py, currentRadius, currentAlpha);
        } else {
          ctx.fillStyle = `rgba(226, 232, 240, ${currentAlpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(px, py, currentRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("mousemove", onMouseMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        width: "100vw",
        height: "100vh",
        zIndex: 0,
        pointerEvents: "none",
        background: "transparent",
      }}
    />
  );
};

export default Starfield3DBackground;
