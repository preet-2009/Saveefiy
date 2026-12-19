import { useEffect, useRef } from 'react';

interface Flake {
  x: number;
  y: number;
  r: number;
  speedY: number;
  speedX: number;
  swayPhase: number;
  swayAmp: number;
  alpha: number;
  crisp: boolean;
}

/**
 * Pure black & snow-white ambient snowfall canvas + soft white blurred orbs.
 */
export function SnowCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];
    let rafId: number | null = null;

    const getFlakeCount = () => {
      const area = window.innerWidth * window.innerHeight;
      return Math.min(95, Math.max(38, Math.floor(area / 18000)));
    };

    const createFlake = (randomY = true): Flake => ({
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -8,
      r: 0.75 + Math.random() * 1.9,
      speedY: 0.28 + Math.random() * 0.65,
      speedX: (Math.random() - 0.5) * 0.22,
      swayPhase: Math.random() * Math.PI * 2,
      swayAmp: 0.15 + Math.random() * 0.35,
      alpha: 0.25 + Math.random() * 0.65,
      crisp: Math.random() < 0.35,
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = getFlakeCount();
      if (flakes.length === 0) {
        flakes = Array.from({ length: targetCount }, () => createFlake(true));
      } else if (flakes.length < targetCount) {
        while (flakes.length < targetCount) flakes.push(createFlake(true));
      } else if (flakes.length > targetCount) {
        flakes.length = targetCount;
      }
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];
        if (!f) continue;
        if (!prefersReduced) {
          f.swayPhase += 0.012;
          f.y += f.speedY;
          f.x += f.speedX + Math.sin(f.swayPhase) * f.swayAmp;

          if (f.y > height + 6) {
            flakes[i] = createFlake(false);
            continue;
          }
          if (f.x > width + 6) f.x = -6;
          else if (f.x < -6) f.x = width + 6;
        }

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = f.crisp
          ? `rgba(255, 255, 255, ${f.alpha})`
          : `rgba(226, 232, 240, ${f.alpha * 0.85})`;
        ctx.fill();
      }
      if (!prefersReduced) {
        rafId = requestAnimationFrame(draw);
      }
    };

    resize();
    draw();

    const onResize = () => {
      resize();
      if (prefersReduced) draw();
    };

    const onVis = () => {
      if (prefersReduced) return;
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      } else if (!document.hidden && !rafId) {
        rafId = requestAnimationFrame(draw);
      }
    };

    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVis);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  return (
    <div className="app-bg" aria-hidden="true">
      <div className="aurora-orb orb-1" />
      <div className="aurora-orb orb-2" />
      <canvas ref={canvasRef} className="snow-canvas" />
    </div>
  );
}
