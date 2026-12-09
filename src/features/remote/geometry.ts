import type { Point } from './control';

export type Size = { width: number; height: number };
export type Rect = Size & { left: number; top: number };
/** `x`/`y`: how far the zoomed video is moved from the centre. */
export type Zoom = { scale: number; x: number; y: number };

export const NO_ZOOM: Zoom = { scale: 1, x: 0, y: 0 };
const MAX_SCALE = 4;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export function clampZoom(zoom: Zoom, view: Size): Zoom {
  const scale = clamp(zoom.scale, 1, MAX_SCALE);
  const maxX = (view.width * (scale - 1)) / 2;
  const maxY = (view.height * (scale - 1)) / 2;
  return { scale, x: clamp(zoom.x, -maxX, maxX) || 0, y: clamp(zoom.y, -maxY, maxY) || 0 };
}

/** Where the video view sits. It's resized rather than transformed (Android video surfaces). */
export function videoFrame(view: Size, zoom: Zoom): Rect {
  const width = view.width * zoom.scale;
  const height = view.height * zoom.scale;
  return {
    width,
    height,
    left: (view.width - width) / 2 + zoom.x,
    top: (view.height - height) / 2 + zoom.y,
  };
}

/** The picture itself inside that view (fitted as `contain`, so without the black bars). */
export function pictureRect(view: Size, video: Size, zoom: Zoom): Rect {
  const frame = videoFrame(view, zoom);
  const fit = Math.min(frame.width / video.width, frame.height / video.height);
  const width = video.width * fit;
  const height = video.height * fit;
  return {
    width,
    height,
    left: frame.left + (frame.width - width) / 2,
    top: frame.top + (frame.height - height) / 2,
  };
}

export const isInside = (p: Point, r: Rect) =>
  p.x >= r.left && p.x <= r.left + r.width && p.y >= r.top && p.y <= r.top + r.height;

/** Screen point → 0–1 of the picture, held at the edges. */
export const toPicture = (p: Point, r: Rect): Point => ({
  x: clamp((p.x - r.left) / r.width, 0, 1),
  y: clamp((p.y - r.top) / r.height, 0, 1),
});

/** New zoom that keeps the video under the fingers while they pinch and move. */
export function pinchZoom(
  from: { zoom: Zoom; focal: Point; spread: number },
  now: { focal: Point; spread: number },
  view: Size,
): Zoom {
  const scale = clamp((from.zoom.scale * now.spread) / from.spread, 1, MAX_SCALE);
  const ratio = scale / from.zoom.scale;
  const cx = view.width / 2;
  const cy = view.height / 2;
  return clampZoom(
    {
      scale,
      x: now.focal.x - cx - (from.focal.x - cx - from.zoom.x) * ratio,
      y: now.focal.y - cy - (from.focal.y - cy - from.zoom.y) * ratio,
    },
    view,
  );
}
