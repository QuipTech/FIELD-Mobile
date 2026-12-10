import { filterLines } from '../history/TranscriptSheet';

describe('filterLines', () => {
  const text = 'Hello there\n\nThe pump is leaking\nCheck the hose';

  it('keeps every non-empty line without a search', () => {
    expect(filterLines(text, '')).toEqual(['Hello there', 'The pump is leaking', 'Check the hose']);
  });

  it('keeps only the lines that match, ignoring case', () => {
    expect(filterLines(text, 'PUMP')).toEqual(['The pump is leaking']);
    expect(filterLines(text, 'zzz')).toEqual([]);
  });
});
