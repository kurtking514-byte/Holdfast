// Weather drawn over the screen, on the base and in fights: rain streaks, falling snow, fog,
// heat haze and lightning. Nothing here changes the game state.

import type { WeatherId } from './weather';

const drops = Array.from({ length: 240 }, () => ({ x: Math.random(), y: Math.random(), v: 0.8 + Math.random() * 0.6 }));
const flakes = Array.from({ length: 170 }, () => ({ x: Math.random(), y: Math.random(), v: 0.6 + Math.random() * 0.6, p: Math.random() * 6 }));
let t = 0;
let flash = 0;
const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A lightning flash, with the thunder. */
export function lightning(): void {
  flash = 1;
}

export function drawWeather(ctx: CanvasRenderingContext2D, kind: WeatherId, dt: number): void {
  const DW = ctx.canvas.width;
  const DH = ctx.canvas.height;
  const px = Math.max(1, Math.round(window.devicePixelRatio || 1));
  t += dt;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (kind === 'rain' || kind === 'storm') {
    ctx.fillStyle = 'rgba(30,40,60,0.12)';
    ctx.fillRect(0, 0, DW, DH);
    ctx.strokeStyle = 'rgba(180,200,230,0.32)';
    ctx.lineWidth = px;
    ctx.beginPath();
    const n = kind === 'storm' ? drops.length : 150;
    for (let i = 0; i < n; i++) {
      const d = drops[i];
      const y = (d.y + t * d.v * 1.7) % 1;
      const x = (d.x + y * 0.12) % 1;
      ctx.moveTo(x * DW, y * DH);
      ctx.lineTo(x * DW - 3 * px, y * DH + 14 * px);
    }
    ctx.stroke();
  } else if (kind === 'snow') {
    // A frosty white over everything, and big soft flakes
    ctx.fillStyle = 'rgba(215,224,238,0.2)';
    ctx.fillRect(0, 0, DW, DH);
    ctx.fillStyle = 'rgba(250,252,255,0.9)';
    for (const f of flakes) {
      const y = (f.y + t * f.v * 0.12) % 1;
      const x = (f.x + Math.sin(t * 0.8 + f.p) * 0.01 + 1) % 1;
      const k = f.v > 0.9 ? 3 : 2;
      ctx.fillRect(Math.round(x * DW), Math.round(y * DH), k * px, k * px);
    }
  } else if (kind === 'fog') {
    ctx.fillStyle = 'rgba(168,174,168,0.3)';
    ctx.fillRect(0, 0, DW, DH);
    for (let i = 0; i < 5; i++) {
      const x = (((i * 0.27 + t * 0.008 * (1 + i * 0.3)) % 1.4) - 0.2) * DW;
      const y = (0.15 + i * 0.18) * DH;
      const r = Math.max(DW, DH) * 0.35;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(176,182,176,0.3)');
      g.addColorStop(1, 'rgba(176,182,176,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  } else if (kind === 'heat') {
    ctx.fillStyle = 'rgba(255,170,80,0.07)';
    ctx.fillRect(0, 0, DW, DH);
  }
  if (flash > 0) {
    if (!reduced) {
      ctx.fillStyle = `rgba(230,236,255,${0.5 * flash})`;
      ctx.fillRect(0, 0, DW, DH);
    }
    flash = Math.max(0, flash - dt * 3);
  }
  ctx.restore();
}
