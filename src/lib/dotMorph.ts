/**
 * Soft DotMorph particle-swarm transition engine for Saveefiy.
 * Dissolves UI elements into soft monochrome dots that travel in a cohesive curved bunch
 * and materialize smoothly into the destination content/box.
 */

export interface DotPoint {
  x: number;
  y: number;
}

export interface DotMorphOptions {
  duration?: number;
  count?: number;
  outlineOnly?: boolean;
  noBlur?: boolean;
  noTargetHide?: boolean;
  revealAt?: number;
  arcSign?: 1 | -1;
}

interface MorphParticle {
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  px: number;
  py: number;
  delay: number;
  r: number;
  alpha: number;
  swirlSeed: number;
  bunchPull: number;
}

interface BurstParticle {
  angle: number;
  maxDist: number;
  r: number;
  alpha: number;
}

interface MorphRun {
  type: 'morph';
  start: number;
  duration: number;
  particles: MorphParticle[];
  targets: HTMLElement[];
  srcCenter: DotPoint;
  dxCenter: number;
  dyCenter: number;
  nx: number;
  ny: number;
  arcAmp: number;
  revealed: boolean;
  revealAt: number;
  noBlur: boolean;
  cleanup: (() => void) | null;
}

interface BurstRun {
  type: 'burst';
  start: number;
  duration: number;
  cx: number;
  cy: number;
  particles: BurstParticle[];
  cleanup: null;
  targets?: undefined;
}

type ActiveRun = MorphRun | BurstRun;

type ElementInput = Element | Element[] | NodeListOf<Element> | null | undefined;

let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let dpr = 1;
let width = 0;
let height = 0;
let rafId: number | null = null;
const activeRuns: ActiveRun[] = [];

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function resize(): void {
  if (!canvas || !ctx) return;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function ensureCanvas(): void {
  if (typeof document === 'undefined' || canvas) return;
  canvas = document.createElement('canvas');
  canvas.id = 'morphCanvas';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText =
    'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9998;';
  document.body.appendChild(canvas);
  ctx = canvas.getContext('2d');
  resize();
  window.addEventListener('resize', resize);
}

function toElements(input: ElementInput): HTMLElement[] {
  if (!input) return [];
  const list: Element[] =
    Array.isArray(input)
      ? input
      : input instanceof NodeList
        ? Array.from(input)
        : [input];
  return list.filter((el): el is HTMLElement => {
    if (!(el instanceof HTMLElement)) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
}

function sampleRects(
  elements: HTMLElement[],
  totalCount: number,
  outlineOnly = false,
): DotPoint[] {
  const rects = elements
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.height > 0);
  if (rects.length === 0) return [];

  const weights = rects.map((r) => Math.max(1800, Math.sqrt(r.width * r.height) * 40));
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  const points: DotPoint[] = [];
  rects.forEach((r, idx) => {
    const w = weights[idx] ?? 1800;
    const count = Math.max(10, Math.round((w / totalWeight) * totalCount));
    for (let i = 0; i < count; i += 1) {
      if (outlineOnly) {
        const t = i / count;
        const perim = 2 * (r.width + r.height);
        const pos = t * perim;
        let x: number;
        let y: number;
        if (pos < r.width) {
          x = r.left + pos;
          y = r.top;
        } else if (pos < r.width + r.height) {
          x = r.right;
          y = r.top + (pos - r.width);
        } else if (pos < 2 * r.width + r.height) {
          x = r.right - (pos - (r.width + r.height));
          y = r.bottom;
        } else {
          x = r.left;
          y = r.bottom - (pos - (2 * r.width + r.height));
        }
        points.push({
          x: x + (Math.random() - 0.5) * 4,
          y: y + (Math.random() - 0.5) * 4,
        });
      } else {
        const rx = (Math.random() + Math.random()) * 0.5;
        const ry = (Math.random() + Math.random()) * 0.5;
        points.push({
          x: r.left + rx * r.width,
          y: r.top + ry * r.height,
        });
      }
    }
  });
  return points;
}

function centroid(points: DotPoint[]): DotPoint {
  if (!points.length) {
    return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  }
  let sx = 0;
  let sy = 0;
  for (const p of points) {
    sx += p.x;
    sy += p.y;
  }
  return { x: sx / points.length, y: sy / points.length };
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function tick(now: number): void {
  if (!ctx) return;
  ctx.clearRect(0, 0, width, height);

  for (let rIdx = activeRuns.length - 1; rIdx >= 0; rIdx -= 1) {
    const run = activeRuns[rIdx];
    if (!run) continue;
    const rawT = Math.min(1, (now - run.start) / run.duration);

    if (run.type === 'morph') {
      if (!run.revealed && rawT >= run.revealAt) {
        run.revealed = true;
        run.targets.forEach((el) => {
          el.style.transition = run.noBlur
            ? 'opacity 380ms cubic-bezier(0.22,1,0.36,1), transform 420ms cubic-bezier(0.22,1,0.36,1)'
            : 'opacity 360ms cubic-bezier(0.22,1,0.36,1), transform 400ms cubic-bezier(0.22,1,0.36,1), filter 340ms ease-out';
          el.style.opacity = '1';
          el.style.transform = 'scale(1)';
          if (!run.noBlur) el.style.filter = 'blur(0px)';
        });
      }

      for (let i = 0; i < run.particles.length; i += 1) {
        const p = run.particles[i];
        if (!p) continue;
        const localT = Math.max(0, Math.min(1, (rawT - p.delay) / (1 - p.delay)));
        const e = easeInOutSine(localT);

        const bell = Math.sin(localT * Math.PI);
        const bunchCx = run.srcCenter.x + run.dxCenter * e + run.nx * run.arcAmp * bell;
        const bunchCy = run.srcCenter.y + run.dyCenter * e + run.ny * run.arcAmp * bell;

        const linearX = p.sx + (p.tx - p.sx) * e;
        const linearY = p.sy + (p.ty - p.sy) * e;

        const pull = bell * p.bunchPull;
        const x = linearX * (1 - pull) + bunchCx * pull + run.nx * p.swirlSeed * bell;
        const y = linearY * (1 - pull) + bunchCy * pull + run.ny * p.swirlSeed * bell;

        const fadeIn = localT < 0.16 ? localT / 0.16 : 1;
        const fadeOut = localT > 0.68 ? 1 - easeOutCubic((localT - 0.68) / 0.32) : 1;
        const alpha = p.alpha * fadeIn * fadeOut;

        if (alpha > 0.01) {
          const speed = Math.hypot(x - p.px, y - p.py);
          if (speed > 1.8) {
            ctx.beginPath();
            ctx.moveTo(p.px, p.py);
            ctx.lineTo(x, y);
            ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.24})`;
            ctx.lineWidth = p.r * 0.8;
            ctx.lineCap = 'round';
            ctx.stroke();
          }

          ctx.beginPath();
          ctx.arc(x, y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.94})`;
          ctx.fill();
        }

        p.px = x;
        p.py = y;
      }
    } else {
      const e = easeOutCubic(rawT);
      for (const p of run.particles) {
        const d = p.maxDist * e;
        const x = run.cx + Math.cos(p.angle) * d;
        const y = run.cy + Math.sin(p.angle) * d;
        const alpha = p.alpha * (1 - rawT);
        if (alpha <= 0.01) continue;
        ctx.beginPath();
        ctx.arc(x, y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.92})`;
        ctx.fill();
      }
    }

    if (rawT >= 1) {
      if (run.cleanup) run.cleanup();
      activeRuns.splice(rIdx, 1);
    }
  }

  if (activeRuns.length > 0) {
    rafId = requestAnimationFrame(tick);
  } else {
    ctx.clearRect(0, 0, width, height);
    rafId = null;
  }
}

function ensureLoop(): void {
  if (!rafId && activeRuns.length > 0) {
    rafId = requestAnimationFrame(tick);
  }
}

export function captureDots(elements: ElementInput, count = 180): DotPoint[] | null {
  if (typeof window === 'undefined' || prefersReducedMotion()) return null;
  const els = toElements(elements);
  if (!els.length) return null;
  return sampleRects(els, count, false);
}

export function playDotsTo(
  sourcePoints: DotPoint[] | null,
  targetElements: ElementInput,
  opts: DotMorphOptions = {},
): void {
  if (typeof window === 'undefined' || prefersReducedMotion()) return;
  ensureCanvas();

  const targets = toElements(targetElements);
  if (!targets.length && (!sourcePoints || !sourcePoints.length)) return;

  for (let i = activeRuns.length - 1; i >= 0; i -= 1) {
    const r = activeRuns[i];
    if (r && r.type === 'morph' && targets.some((t) => r.targets.includes(t))) {
      if (r.cleanup) r.cleanup();
      activeRuns.splice(i, 1);
    }
  }

  const duration = opts.duration ?? 820;
  const count = opts.count ?? (sourcePoints && sourcePoints.length ? sourcePoints.length : 100);
  const outlineOnly = Boolean(opts.outlineOnly);
  const dstPoints = targets.length
    ? sampleRects(targets, count, outlineOnly)
    : [{ x: window.innerWidth / 2, y: window.innerHeight / 2 }];

  const srcPoints =
    sourcePoints && sourcePoints.length
      ? sourcePoints
      : [{ x: window.innerWidth / 2, y: window.innerHeight / 2 }];

  const srcCenter = centroid(srcPoints);
  const dstCenter = centroid(dstPoints);
  const dxCenter = dstCenter.x - srcCenter.x;
  const dyCenter = dstCenter.y - srcCenter.y;
  const dist = Math.hypot(dxCenter, dyCenter) || 1;
  const nx = -dyCenter / dist;
  const ny = dxCenter / dist;
  const arcSide = opts.arcSign ?? (dxCenter >= 0 ? -1 : 1);
  const arcAmp = Math.min(64, Math.max(14, dist * 0.14)) * arcSide;

  const total = Math.max(srcPoints.length, dstPoints.length);
  const particles: MorphParticle[] = [];
  for (let i = 0; i < total; i += 1) {
    const s = srcPoints[i % srcPoints.length];
    const d = dstPoints[i % dstPoints.length];
    if (!s || !d) continue;
    particles.push({
      sx: s.x,
      sy: s.y,
      tx: d.x,
      ty: d.y,
      px: s.x,
      py: s.y,
      delay: Math.random() * 0.14,
      r: 0.9 + Math.random() * 1.45,
      alpha: 0.36 + Math.random() * 0.48,
      swirlSeed: (Math.random() - 0.5) * 14,
      bunchPull: 0.48 + Math.random() * 0.34,
    });
  }

  const noTargetHide = Boolean(opts.noTargetHide);
  const noBlur = Boolean(opts.noBlur);
  const revealAt = opts.revealAt ?? 0.46;

  if (!noTargetHide) {
    targets.forEach((el) => {
      el.style.transition = 'none';
      el.style.opacity = '0';
      el.style.transform = 'scale(0.985)';
      if (!noBlur) el.style.filter = 'blur(1.2px)';
    });
  }

  const cleanup = noTargetHide
    ? null
    : () => {
        targets.forEach((el) => {
          el.style.transition = '';
          el.style.opacity = '';
          el.style.transform = '';
          if (!noBlur) el.style.filter = '';
        });
      };

  activeRuns.push({
    type: 'morph',
    start: performance.now(),
    duration,
    particles,
    targets,
    srcCenter,
    dxCenter,
    dyCenter,
    nx,
    ny,
    arcAmp,
    revealed: noTargetHide,
    revealAt,
    noBlur,
    cleanup,
  });

  ensureLoop();
}

export function morphElements(
  fromElements: ElementInput,
  toElementsInput: ElementInput,
  opts: DotMorphOptions = {},
): void {
  const pts = captureDots(fromElements, opts.count ?? 140);
  playDotsTo(pts, toElementsInput, opts);
}

export function burstDots(originEl: ElementInput, count = 65): void {
  if (typeof window === 'undefined' || prefersReducedMotion()) return;
  ensureCanvas();

  const els = toElements(originEl);
  const first = els[0];
  const rect = first
    ? first.getBoundingClientRect()
    : { left: width / 2, top: height / 2, width: 0, height: 0 };
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  const particles: BurstParticle[] = Array.from({ length: count }, () => ({
    angle: Math.random() * Math.PI * 2,
    maxDist: 65 + Math.random() * 210,
    r: 0.9 + Math.random() * 1.5,
    alpha: 0.35 + Math.random() * 0.5,
  }));

  activeRuns.push({
    type: 'burst',
    start: performance.now(),
    duration: 620,
    cx,
    cy,
    particles,
    cleanup: null,
  });

  ensureLoop();
}

export const DotMorph = {
  capture: captureDots,
  playTo: playDotsTo,
  morph: morphElements,
  burst: burstDots,
};
