// Touch and mouse controls for the map: tap, drag to pan, pinch or wheel to zoom.

import { Camera, screenToWorld } from './render';

export const MIN_ZOOM = 0.4;
export const MAX_ZOOM = 3;

export function setupInput(
  canvas: HTMLCanvasElement,
  cam: Camera,
  onTap: (sx: number, sy: number) => void,
  clampCamera: () => void,
): void {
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
    const r = canvas.getBoundingClientRect();
    const before = screenToWorld(cam, r.width, r.height, sx, sy);
    cam.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, cam.zoom * factor));
    const after = screenToWorld(cam, r.width, r.height, sx, sy);
    cam.x += before.x - after.x;
    cam.y += before.y - after.y;
    clampCamera();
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
        cam.x -= (p.x - prev.x) / cam.zoom;
        cam.y -= (p.y - prev.y) / cam.zoom;
        clampCamera();
      }
    } else if (pointers.size === 2) {
      const now = pinchInfo();
      if (now && lastPinch) {
        cam.x -= (now.mx - lastPinch.mx) / cam.zoom;
        cam.y -= (now.my - lastPinch.my) / cam.zoom;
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

  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const p = pos(e);
      zoomAt(p.x, p.y, e.deltaY < 0 ? 1.12 : 1 / 1.12);
    },
    { passive: false },
  );
}
