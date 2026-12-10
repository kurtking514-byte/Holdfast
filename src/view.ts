// The camera, and how map positions turn into screen positions. Shared by both renderers
// and the touch controls, so a tap always lands on what is drawn under the finger.

import { BuildingId, MAP_SIZE } from './data';

/** World pixels per map tile. One world pixel is one art pixel of the tileset. */
export const TILE = 32;
export const WORLD = MAP_SIZE * TILE;

/** x,y = the world point at the screen center. zoom = CSS pixels per world pixel (before snapping). */
export interface Camera { x: number; y: number; zoom: number }

export interface View {
  selectedBuilding: number | null;
  selectedDebris: { x: number; y: number } | null;
  ghost: { type: BuildingId; x: number; y: number; ok: boolean } | null;
}

/** Where the world sits on the canvas, in device pixels. */
export interface Viewport {
  S: number; // device pixels per world pixel: always a whole number, so pixel art stays crisp
  dpr: number;
  ox: number; // device position of world (0,0)
  oy: number;
  DW: number; // canvas size in device pixels
  DH: number;
}

export function dpr(): number {
  return window.devicePixelRatio || 1;
}

/** The zoom the screen actually shows: snapped so each art pixel is a whole number of device pixels. */
export function shownZoom(cam: Camera): number {
  const r = dpr();
  return Math.max(1, Math.round(cam.zoom * r)) / r;
}

export function viewport(cam: Camera, W: number, H: number): Viewport {
  const r = dpr();
  const S = Math.max(1, Math.round(cam.zoom * r));
  return {
    S,
    dpr: r,
    ox: Math.round((W * r) / 2 - cam.x * S),
    oy: Math.round((H * r) / 2 - cam.y * S),
    DW: Math.round(W * r),
    DH: Math.round(H * r),
  };
}

/** sx, sy in CSS pixels from the canvas' top-left corner. */
export function screenToWorld(cam: Camera, W: number, H: number, sx: number, sy: number) {
  const v = viewport(cam, W, H);
  return { x: (sx * v.dpr - v.ox) / v.S, y: (sy * v.dpr - v.oy) / v.S };
}
