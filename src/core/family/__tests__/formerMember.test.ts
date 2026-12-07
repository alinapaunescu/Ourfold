// "A former member" (D12): someone whose log, tick or note stays after they left has no readable profile.
import { isFormerMember, memberDisplayName } from '../formerMember';

jest.mock('@/core/db', () => ({}));
jest.mock('@/core/auth', () => ({}));

const members = [
  { user_id: 'alina', display_name: 'Alina' },
  { user_id: 'alex', display_name: '  ' },
];
const labels = { former: 'a former member', unnamed: 'Someone' };

describe('memberDisplayName', () => {
  it('shows a member’s name', () => {
    expect(memberDisplayName(members, 'alina', labels)).toBe('Alina');
  });

  it('shows "a former member" for someone no longer in the family', () => {
    expect(memberDisplayName(members, 'sam', labels)).toBe('a former member');
    expect(memberDisplayName([], 'alina', labels)).toBe('a former member');
  });

  it('a member without a name is not a former member', () => {
    expect(memberDisplayName(members, 'alex', labels)).toBe('Someone');
    expect(memberDisplayName([{ user_id: 'x', display_name: null }], 'x', labels)).toBe('Someone');
  });
});

it('isFormerMember', () => {
  expect(isFormerMember(members, 'alina')).toBe(false);
  expect(isFormerMember(members, 'alex')).toBe(false);
  expect(isFormerMember(members, 'sam')).toBe(true);
});
