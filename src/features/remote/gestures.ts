import { pointerMessage, type Point } from './control';
import { isInside, pictureRect, toPicture } from './geometry';
import { createTwoFingerGesture, type SurfaceContext } from './twoFingers';

/** Turns touches into pointer messages: tap, drag and long press (right click). */

const DRAG_SLOP = 10;
const LONG_PRESS_MS = 500;

type State =
  | { kind: 'idle' }
  | { kind: 'pressed'; start: Point } // nothing sent yet: could still be any gesture
  | { kind: 'dragging'; last: Point }
  | { kind: 'two'; gesture: ReturnType<typeof createTwoFingerGesture> }
  | { kind: 'done' }; // ignore until every finger is up

export function createGestures(context: SurfaceContext) {
  let state: State = { kind: 'idle' };
  let hold: ReturnType<typeof setTimeout> | undefined;

  const picture = () => {
    const video = context.video();
    return video ? pictureRect(context.view(), video, context.zoom()) : null;
  };
  /** A press that starts on the black bars is ignored. */
  const at = (point: Point) => {
    const rect = picture();
    return rect && isInside(point, rect) ? toPicture(point, rect) : null;
  };
  const click = (point: Point, button: 0 | 2) => {
    const target = at(point);
    if (!target) return;
    context.send(pointerMessage('down', target, button));
    context.send(pointerMessage('up', target, button));
  };
  const drag = (action: 'move' | 'up' | 'cancel', point: Point) => {
    const rect = picture();
    if (rect) context.send(pointerMessage(action, toPicture(point, rect)));
  };

  function update(points: Point[]) {
    const first = points[0];
    if (!first) return;
    if (points.length >= 2) {
      if (state.kind === 'two') return state.gesture.move(points);
      if (state.kind === 'done') return;
      clearTimeout(hold);
      if (state.kind === 'dragging') drag('cancel', state.last);
      state = { kind: 'two', gesture: createTwoFingerGesture(points, context) };
    } else if (state.kind === 'idle') {
      state = { kind: 'pressed', start: first };
      hold = setTimeout(() => {
        click(first, 2);
        state = { kind: 'done' };
      }, LONG_PRESS_MS);
    } else if (state.kind === 'pressed') {
      const start = state.start;
      if (Math.hypot(first.x - start.x, first.y - start.y) < DRAG_SLOP) return;
      clearTimeout(hold);
      const target = at(start);
      if (!target) {
        state = { kind: 'done' };
        return;
      }
      context.send(pointerMessage('down', target));
      drag('move', first);
      state = { kind: 'dragging', last: first };
    } else if (state.kind === 'dragging') {
      drag('move', first);
      state = { kind: 'dragging', last: first };
    } else if (state.kind === 'two') {
      state = { kind: 'done' };
    }
  }

  function finish(action: 'up' | 'cancel') {
    clearTimeout(hold);
    if (state.kind === 'pressed' && action === 'up') click(state.start, 0);
    else if (state.kind === 'dragging') drag(action, state.last);
    state = { kind: 'idle' };
  }

  return {
    /** Every finger currently down, relative to the surface. */
    update,
    release: () => finish('up'),
    cancel: () => finish('cancel'),
  };
}
