/** Messages for the `control` data channel. x and y are 0–1 of the video picture. */

export type Point = { x: number; y: number };
export type PointerAction = 'down' | 'move' | 'up' | 'cancel';
export type NamedKey =
  'Enter' | 'Backspace' | 'Tab' | 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';

const round = (n: number) => Math.round(n * 10_000) / 10_000;

export const pointerMessage = (action: PointerAction, at: Point, button: 0 | 2 = 0) => ({
  v: 1,
  type: 'pointer',
  action,
  x: round(at.x),
  y: round(at.y),
  button,
});

export const wheelMessage = (at: Point, deltaX: number, deltaY: number) => ({
  v: 1,
  type: 'wheel',
  x: round(at.x),
  y: round(at.y),
  deltaX: Math.round(deltaX),
  deltaY: Math.round(deltaY),
});

export const keyMessage = (action: 'down' | 'up', key: NamedKey) => ({
  v: 1,
  type: 'key',
  action,
  key,
  code: key,
  alt: false,
  ctrl: false,
  shift: false,
  meta: false,
});

export const textMessage = (text: string) => ({ v: 1, type: 'text', text });

/** What changed in the hidden keyboard field: characters removed from the end, then added. */
export function typedChange(before: string, after: string) {
  const a = Array.from(before);
  const b = Array.from(after);
  let same = 0;
  while (same < a.length && same < b.length && a[same] === b[same]) same++;
  return { removed: a.length - same, added: b.slice(same).join('') };
}
