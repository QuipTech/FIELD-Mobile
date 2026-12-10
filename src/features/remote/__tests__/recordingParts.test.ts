import { MAX_PART, MIN_PART, nextPartLength } from '../recording/parts';

describe('nextPartLength', () => {
  it('waits until a part is at least 5 MiB', () => {
    expect(nextPartLength(0, false)).toBe(0);
    expect(nextPartLength(MIN_PART - 1, false)).toBe(0);
    expect(nextPartLength(MIN_PART, false)).toBe(MIN_PART);
  });

  it('never sends more than 32 MiB at once', () => {
    expect(nextPartLength(MAX_PART * 2, false)).toBe(MAX_PART);
    expect(nextPartLength(MAX_PART + 10, true)).toBe(MAX_PART);
  });

  it('lets the last part be any size, but not empty', () => {
    expect(nextPartLength(1234, true)).toBe(1234);
    expect(nextPartLength(0, true)).toBe(0);
  });
});
