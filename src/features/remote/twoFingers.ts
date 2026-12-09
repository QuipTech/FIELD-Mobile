import { wheelMessage, type Point } from './control';
import { pictureRect, pinchZoom, toPicture, type Size, type Zoom } from './geometry';

/**
 * Two fingers: pinch zooms; dragging scrolls the tablet, or moves the picture when zoomed in.
 * The choice is made once per gesture.
 */

const PINCH_SLOP = 24;
const DRAG_SLOP = 12;
const SCROLL_SPEED = 2;

export type SurfaceContext = {
  view: () => Size;
  /** null until the first frame: nothing is sent before its size is known. */
  video: () => Size | null;
  zoom: () => Zoom;
  setZoom: (zoom: Zoom) => void;
  send: (message: object) => void;
};

const measure = ([a, b]: Point[]) => ({
  focal: { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 },
  spread: Math.max(1, Math.hypot(a!.x - b!.x, a!.y - b!.y)),
});

export function createTwoFingerGesture(points: Point[], context: SurfaceContext) {
  const from = { ...measure(points), zoom: context.zoom() };
  let last = from.focal;
  let mode: 'zoom' | 'scroll' | null = null;

  return {
    move(next: Point[]) {
      const now = measure(next);
      if (!mode) {
        if (Math.abs(now.spread - from.spread) > PINCH_SLOP) mode = 'zoom';
        else if (Math.hypot(now.focal.x - from.focal.x, now.focal.y - from.focal.y) > DRAG_SLOP) {
          mode = from.zoom.scale > 1 ? 'zoom' : 'scroll';
        } else return;
      }
      if (mode === 'zoom') return context.setZoom(pinchZoom(from, now, context.view()));
      const video = context.video();
      if (!video) return;
      const picture = pictureRect(context.view(), video, context.zoom());
      // Fingers moving up scroll down, as on a touch screen.
      context.send(
        wheelMessage(
          toPicture(now.focal, picture),
          (last.x - now.focal.x) * SCROLL_SPEED,
          (last.y - now.focal.y) * SCROLL_SPEED,
        ),
      );
      last = now.focal;
    },
  };
}
