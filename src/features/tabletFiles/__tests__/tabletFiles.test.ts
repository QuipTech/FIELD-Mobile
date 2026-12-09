import { ApiError } from '@/lib/http';
import { sendErrorMessage, sendForm } from '../api';
import { sendProblem, windowsName, withSafeNames, type SendFile } from '../rules';

const MB = 1024 * 1024;
const file = (name: string, size = 10): SendFile => ({
  uri: `file:///${name}`,
  name,
  type: 'text/plain',
  size,
});

describe('send rules', () => {
  it('makes names Windows accepts', () => {
    expect(windowsName('a<b>:c?.txt')).toBe('a_b__c_.txt');
    expect(windowsName('report. ')).toBe('report');
    expect(windowsName('CON.txt')).toBe('_CON.txt');
    expect(windowsName('...')).toBe('file');
    expect(windowsName(`${'x'.repeat(300)}.pdf`)).toHaveLength(200);
  });

  it('keeps names unique, ignoring case', () => {
    const names = withSafeNames([file('a.txt'), file('A.txt'), file('a.txt')]).map((f) => f.name);
    expect(names).toEqual(['a.txt', 'A (2).txt', 'a (3).txt']);
  });

  it('checks the limits', () => {
    expect(sendProblem([file('ok', 5 * MB)])).toBeUndefined();
    expect(sendProblem([file('e', 0)])).toMatch('empty');
    expect(sendProblem([file('big', 5 * MB + 1)])).toMatch('over 5 MB');
    expect(sendProblem(Array.from({ length: 5 }, (_, i) => file(`${i}`, 5 * MB)))).toMatch('20 MB');
    expect(sendProblem(Array.from({ length: 33 }, (_, i) => file(`${i}`)))).toMatch('32 files');
  });
});

describe('send request', () => {
  it('has sendId, names and one part per file, nothing else', () => {
    const append = jest.fn();
    const original = globalThis.FormData;
    globalThis.FormData = function () {
      return { append };
    } as unknown as typeof FormData;
    sendForm('id-1', [file('a.txt'), file('b.txt')]);
    globalThis.FormData = original;
    expect(append.mock.calls.map((c) => c[0])).toEqual(['sendId', 'names', 'files', 'files']);
    expect(append.mock.calls[1]![1]).toBe('["a.txt","b.txt"]');
  });

  it('explains server codes', () => {
    expect(sendErrorMessage(new ApiError(409, 'x', 'machine_has_no_tablet'))).toMatch('no tablet');
  });
});
