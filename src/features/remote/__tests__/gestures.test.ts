import { NO_ZOOM, pictureRect, toPicture, type Zoom } from '../geometry';
import { createGestures } from '../gestures';

// A 16:10 tablet in an 800×400 view: picture 640×400 with 80 px bars left and right.
const view = { width: 800, height: 400 };
const video = { width: 1280, height: 800 };

function setup(start: Zoom = NO_ZOOM) {
  let zoom = start;
  const sent: Record<string, unknown>[] = [];
  const gestures = createGestures({
    view: () => view,
    video: () => video,
    zoom: () => zoom,
    setZoom: (next) => {
      zoom = next;
    },
    send: (m) => sent.push(m as Record<string, unknown>),
  });
  return { gestures, sent, zoom: () => zoom };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('geometry', () => {
  it('measures from the picture, not the black bars', () => {
    const picture = pictureRect(view, video, NO_ZOOM);
    expect(picture).toEqual({ left: 80, top: 0, width: 640, height: 400 });
    expect(toPicture({ x: 80, y: 0 }, picture)).toEqual({ x: 0, y: 0 });
    expect(toPicture({ x: 720, y: 400 }, picture)).toEqual({ x: 1, y: 1 });
  });

  it('allows for zoom and pan', () => {
    const picture = pictureRect(view, video, { scale: 2, x: 100, y: 0 });
    // The view's centre now shows a point left of the picture's middle.
    expect(toPicture({ x: 400, y: 200 }, picture)).toEqual({ x: 0.421875, y: 0.5 });
  });
});

describe('gestures', () => {
  it('sends a tap as down then up', () => {
    const { gestures, sent } = setup();
    gestures.update([{ x: 400, y: 200 }]);
    gestures.release();
    expect(sent.map((m) => [m.action, m.x, m.y, m.button])).toEqual([
      ['down', 0.5, 0.5, 0],
      ['up', 0.5, 0.5, 0],
    ]);
  });

  it('ignores taps on the black bars', () => {
    const { gestures, sent } = setup();
    gestures.update([{ x: 20, y: 200 }]);
    gestures.release();
    expect(sent).toEqual([]);
  });

  it('drags', () => {
    const { gestures, sent } = setup();
    gestures.update([{ x: 400, y: 200 }]);
    gestures.update([{ x: 480, y: 200 }]);
    gestures.release();
    expect(sent.map((m) => [m.action, m.x])).toEqual([
      ['down', 0.5],
      ['move', 0.625],
      ['up', 0.625],
    ]);
  });

  it('right-clicks on a long press, once', () => {
    const { gestures, sent } = setup();
    gestures.update([{ x: 400, y: 200 }]);
    jest.advanceTimersByTime(600);
    gestures.release();
    expect(sent.map((m) => [m.action, m.button])).toEqual([
      ['down', 2],
      ['up', 2],
    ]);
  });

  it('scrolls with two fingers without clicking', () => {
    const { gestures, sent } = setup();
    gestures.update([{ x: 400, y: 300 }]);
    gestures.update([
      { x: 380, y: 300 },
      { x: 420, y: 300 },
    ]);
    gestures.update([
      { x: 380, y: 240 },
      { x: 420, y: 240 },
    ]);
    gestures.release();
    expect(sent).toEqual([expect.objectContaining({ type: 'wheel', deltaX: 0, deltaY: 120 })]);
  });

  it('pinches to zoom and sends nothing', () => {
    const { gestures, sent, zoom } = setup();
    gestures.update([
      { x: 350, y: 200 },
      { x: 450, y: 200 },
    ]);
    gestures.update([
      { x: 300, y: 200 },
      { x: 500, y: 200 },
    ]);
    gestures.release();
    expect(zoom()).toEqual({ scale: 2, x: 0, y: 0 });
    expect(sent).toEqual([]);
  });

  it('cancels a drag when a second finger lands', () => {
    const { gestures, sent } = setup();
    gestures.update([{ x: 400, y: 200 }]);
    gestures.update([{ x: 450, y: 200 }]);
    gestures.update([
      { x: 450, y: 200 },
      { x: 500, y: 200 },
    ]);
    gestures.release();
    expect(sent.map((m) => m.action)).toEqual(['down', 'move', 'cancel']);
  });
});
