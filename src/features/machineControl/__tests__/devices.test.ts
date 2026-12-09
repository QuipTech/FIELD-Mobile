import { formatFieldId, isFieldId } from '@/features/remote/fieldId';
import { matchingDevices, type McDevice } from '../devicesApi';

const device = (label: string, online: boolean, fieldId: string): McDevice => ({
  id: label,
  machine: { id: label, label, manufacturer: 'CAT', model: '793F', site: 'Pit 4' },
  online,
  fieldId,
});
const all = [device('HT-1', false, '482915307'), device('LD-2', true, '111222333')];

it('lists online tablets first and searches by name or FIELD ID', () => {
  expect(matchingDevices(all, '').map((d) => d.id)).toEqual(['LD-2', 'HT-1']);
  expect(matchingDevices(all, 'ht-1').map((d) => d.id)).toEqual(['HT-1']);
  expect(matchingDevices(all, '482 915').map((d) => d.id)).toEqual(['HT-1']);
  expect(matchingDevices(all, 'nope')).toEqual([]);
});

it('accepts a FIELD ID however it is typed or pasted', () => {
  expect(formatFieldId('482-915-307')).toBe('482 915 307');
  expect(isFieldId('482 915 307')).toBe(true);
  expect(isFieldId('48291530')).toBe(false);
});
