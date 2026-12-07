// Settings helpers (D12): the colour lock and the hour stepper.
import { canPickColor, takenColors } from '../colors';
import { shiftHour } from '../components';

jest.mock('@/core/db', () => ({}));
jest.mock('@/core/auth', () => ({}));

describe('the colour lock', () => {
  const members = [
    { user_id: 'alina', display_name: 'Alina', color: '#c0583a' },
    { user_id: 'alex', display_name: 'Alex', color: '#3A6EA5' },
    { user_id: 'cara', display_name: 'Cara', color: null },
  ];

  it('locks the colours the others wear, with their names, and not my own', () => {
    const taken = takenColors(members, 'alina');
    expect([...taken.entries()]).toEqual([['#3A6EA5', 'Alex']]);
    expect(canPickColor('#3a6ea5', taken)).toBe(false);
    expect(canPickColor('#C0583A', taken)).toBe(true);
  });

  it('the partner sees mine locked', () => {
    const taken = takenColors(members, 'alex');
    expect(taken.get('#C0583A')).toBe('Alina');
    expect(canPickColor('#C0583A', taken)).toBe(false);
    expect(canPickColor('#3A6EA5', taken)).toBe(true);
  });

  it('nothing is locked when I’m alone', () => {
    expect(takenColors([members[0]!], 'alina').size).toBe(0);
  });
});

describe('shiftHour', () => {
  it.each<[string, number, string]>([
    ['22:00', 1, '23:00'],
    ['23:00', 1, '00:00'],
    ['00:30', -1, '23:30'],
    ['06:00', -30, '00:00'],
  ])('%s by %s = %s', (value, by, expected) => {
    expect(shiftHour(value, by)).toBe(expected);
  });
});
