// Touch and mouse controls for the base, a fight and the city map: tap, drag to pan, pinch or
// wheel to zoom. Each view says how its camera works (a Pan); the same gestures drive them all.

import { Camera, dpr, screenToWorld, shownZoom } from './view';

// CSS pixels per art pixel. The screen snaps to whole device pixels per art pixel.
export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 5;

/** A view that can be dragged and zoomed. */
export interface Pan {
  cam: Camera;
  scale(): number; // screen pixels per world pixel, as drawn
  toWorld(sx: number, sy: number): { x: number; y: number };
  clamp(): void; // keeps the zoom in range and the view on the map
  wheel(up: boolean): number; // how much one wheel notch zooms
}

/** The base and the fights: snapped to whole device pixels, so the pixel art stays crisp. */
export function snappedPan(cam: Camera, size: () => { W: number; H: number }, clamp: () => void): Pan {
  return {
    cam,
    scale: () => shownZoom(cam),
    toWorld: (sx, sy) => screenToWorld(cam, size().W, size().H, sx, sy),
    clamp: () => {
      cam.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, cam.zoom));
      clamp();
    },
    wheel: (up) => {
      // One wheel notch = one pixel-size step, so every notch visibly zooms.
      const r = dpr();
      const step = Math.max(1, Math.round(cam.zoom * r)) + (up ? 1 : -1);
      return Math.max(1, step) / r / cam.zoom;
    },
  };
}

/** Zoom the view in or out by one step, round the middle of the screen (the map's + and − buttons). */
export type ZoomStep = (zoomIn: boolean) => void;

export function setupInput(canvas: HTMLCanvasElement, view: () => Pan, onTap: (sx: number, sy: number) => void): ZoomStep {
  const pointers = new Map<number, { x: number; y: number }>();
  let tapStart: { x: number; y: number } | null = null;
  let moved = false;
  let lastPinch: { dist: number; mx: number; my: number } | null = null;

  const pos = (e: PointerEvent | WheelEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const pinchInfo = () => {
    const [a, b] = [...pointers.values()];
    if (!a || !b) return null;
    return { dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  };

  const zoomAt = (sx: number, sy: number, factor: number) => {
    const v = view();
    const before = v.toWorld(sx, sy);
    v.cam.zoom *= factor;
    v.clamp();
    const after = v.toWorld(sx, sy);
    v.cam.x += before.x - after.x;
    v.cam.y += before.y - after.y;
    v.clamp();
  };

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    const p = pos(e);
    pointers.set(e.pointerId, p);
    if (pointers.size === 1) {
      tapStart = p;
      moved = false;
    } else {
      tapStart = null; // a second finger means this is not a tap
      lastPinch = pinchInfo();
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const p = pos(e);
    pointers.set(e.pointerId, p);
    if (pointers.size === 1) {
      if (tapStart && Math.hypot(p.x - tapStart.x, p.y - tapStart.y) > 10) moved = true;
      if (moved) {
        const v = view();
        v.cam.x -= (p.x - prev.x) / v.scale();
        v.cam.y -= (p.y - prev.y) / v.scale();
        v.clamp();
      }
    } else if (pointers.size === 2) {
      const now = pinchInfo();
      if (now && lastPinch) {
        const v = view();
        v.cam.x -= (now.mx - lastPinch.mx) / v.scale();
        v.cam.y -= (now.my - lastPinch.my) / v.scale();
        zoomAt(now.mx, now.my, now.dist / lastPinch.dist);
      }
      lastPinch = now;
    }
  });

  const end = (e: PointerEvent) => {
    if (!pointers.has(e.pointerId)) return;
    if (e.type === 'pointerup' && pointers.size === 1 && tapStart && !moved) onTap(tapStart.x, tapStart.y);
    pointers.delete(e.pointerId);
    if (pointers.size < 2) lastPinch = null;
    if (pointers.size > 0) {
      // A finger is still down after a pinch: let it pan, but never count it as a tap.
      tapStart = null;
      moved = true;
    }
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  // The wheel, a touchpad's two-finger scroll or its pinch: a mouse notch is one step; a touchpad
  // sends lots of small ones, added up until they make a step. Sideways scrolling doesn't zoom.
  let wheelSum = 0;
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const d = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY; // lines, on some mice
      wheelSum = Math.sign(d) !== Math.sign(wheelSum) ? d : wheelSum + d;
      const need = e.ctrlKey ? 12 : 50; // a pinch sends tiny steps
      if (Math.abs(wheelSum) < need) return;
      const p = pos(e);
      zoomAt(p.x, p.y, view().wheel(wheelSum < 0));
      wheelSum = 0;
    },
    { passive: false },
  );
  const step: ZoomStep = (zoomIn) => zoomAt(canvas.clientWidth / 2, canvas.clientHeight / 2, view().wheel(zoomIn));
  // The keyboard: + and − zoom too
  window.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (e.key === '+' || e.key === '=') step(true);
    else if (e.key === '-' || e.key === '_') step(false);
  });
  return step;
}
