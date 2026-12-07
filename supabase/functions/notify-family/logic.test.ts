// notify-family's pure logic (D16): the design's wording, quiet nights, and "isn't done yet".
import {
  HIDDEN_BODY,
  addDays,
  askedDate,
  isoWeekday,
  lateMessages,
  localNow,
  messageBody,
  notificationSettings,
  occursOn,
  quietDelayMinutes,
  wanted,
  whenLabel,
  type ChoreFacts,
} from './logic';

const SAM = 'sam';
const ALEX = 'alex';

function chore(overrides: Partial<ChoreFacts> = {}): ChoreFacts {
  return {
    id: 'c1',
    title: 'Buy nappies',
    rrule: null,
    dtstart_local: null,
    due_date: '2026-12-04',
    due_time: null,
    assignee_user_id: ALEX,
    created_by: SAM,
    notify_if_not_done_by: '18:00',
    ...overrides,
  };
}

describe('the design wording (ourfold-calendar.html "Notification wording")', () => {
  it('words every message as the table does', () => {
    expect(messageBody({ kind: 'asked', title: 'Buy nappies', actorName: 'Sam', when: 'today by 18:00' })).toBe(
      'Sam asked you: Buy nappies · today by 18:00',
    );
    expect(messageBody({ kind: 'finished', title: 'Buy nappies', actorName: 'Alex' })).toBe(
      'Alex finished Buy nappies',
    );
    expect(messageBody({ kind: 'late', title: 'Buy nappies', actorName: 'Alex' })).toBe(
      'Buy nappies isn’t done yet. It’s Alex’s.',
    );
    expect(messageBody({ kind: 'late', title: 'Buy nappies', actorName: null })).toBe(
      'Buy nappies isn’t done yet. It’s for anyone.',
    );
    expect(messageBody({ kind: 'handed_back', title: 'Buy nappies', actorName: 'Alex' })).toBe(
      'Alex handed back Buy nappies',
    );
  });

  it('names a former member "Someone"', () => {
    expect(messageBody({ kind: 'finished', title: 'Bins', actorName: null })).toBe('Someone finished Bins');
  });

  it('says when, like the app card', () => {
    expect(whenLabel('2026-12-04', '18:00', '2026-12-04')).toBe('today by 18:00');
    expect(whenLabel('2026-12-05', null, '2026-12-04')).toBe('tomorrow');
    expect(whenLabel('2026-12-07', '09:30', '2026-12-04')).toBe('Mon by 09:30');
    expect(whenLabel(null, '09:30', '2026-12-04')).toBe('any time');
  });

  it('hides details with the app’s own sentence', () => {
    expect(HIDDEN_BODY).toBe('You have an update in Ourfold.');
  });
});

describe('Settings', () => {
  it('defaults as the app does', () => {
    expect(notificationSettings(null)).toEqual({ tasks: true, hideDetails: false });
    expect(notificationSettings({ notifications: { hideDetails: true } })).toEqual({ tasks: true, hideDetails: true });
    expect(notificationSettings({ notifications: { tasks: 'no' } })).toEqual({ tasks: true, hideDetails: false });
  });

  it('"Tasks given to you" off stops asks only', () => {
    const off = { tasks: false, hideDetails: false };
    expect(wanted('asked', off)).toBe(false);
    expect(wanted('finished', off)).toBe(true);
    expect(wanted('late', off)).toBe(true);
    expect(wanted('handed_back', off)).toBe(true);
  });
});

describe('quiet nights (22:00–07:00, as on the phone)', () => {
  it.each([
    [7 * 60, 0],
    [12 * 60, 0],
    [22 * 60 - 1, 0],
    [22 * 60, 9 * 60],
    [23 * 60 + 30, 7 * 60 + 30],
    [0, 7 * 60],
    [6 * 60 + 59, 1],
  ])('at minute %i waits %i minutes', (minutes, wait) => {
    expect(quietDelayMinutes(minutes)).toBe(wait);
  });
});

describe('local time in a zone', () => {
  it('reads the wall clock of the family’s zone', () => {
    const instant = Date.UTC(2026, 11, 4, 21, 30); // 21:30Z
    expect(localNow(instant, 'Europe/Bucharest')).toEqual({ date: '2026-12-04', minutes: 23 * 60 + 30 });
    expect(localNow(instant, 'America/Los_Angeles')).toEqual({ date: '2026-12-04', minutes: 13 * 60 + 30 });
    expect(localNow(instant, 'Pacific/Auckland')).toEqual({ date: '2026-12-05', minutes: 10 * 60 + 30 });
  });

  it('follows a DST change', () => {
    // Europe/London springs forward at 01:00Z on 29 March 2026.
    expect(localNow(Date.UTC(2026, 2, 29, 0, 30), 'Europe/London').minutes).toBe(30);
    expect(localNow(Date.UTC(2026, 2, 29, 1, 30), 'Europe/London').minutes).toBe(2 * 60 + 30);
  });

  it('counts calendar days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
    expect(isoWeekday('2026-12-07')).toBe(1);
    expect(isoWeekday('2026-12-06')).toBe(7);
  });
});

describe('occurrences', () => {
  const weekly = chore({ rrule: 'FREQ=WEEKLY;BYDAY=MO,TH', dtstart_local: '2026-11-30T00:00', due_date: null });

  it('a repeating task occurs on its rule’s days', () => {
    expect(occursOn(weekly, '2026-12-03')).toBe(true);
    expect(occursOn(weekly, '2026-12-04')).toBe(false);
    expect(occursOn(weekly, '2026-11-26')).toBe(false); // before it starts
  });

  it('a one-off occurs on its due date; "any time" never', () => {
    expect(occursOn(chore(), '2026-12-04')).toBe(true);
    expect(occursOn(chore({ due_date: null }), '2026-12-04')).toBe(false);
  });

  it('an ask is about the next occurrence', () => {
    expect(askedDate(weekly, '2026-12-04')).toBe('2026-12-07');
    expect(askedDate(weekly, '2026-12-03')).toBe('2026-12-03');
    expect(askedDate(chore(), '2026-12-01')).toBe('2026-12-04');
    expect(askedDate(chore({ due_date: null }), '2026-12-01')).toBeNull();
  });

  it('a broken rule occurs never instead of failing', () => {
    expect(occursOn(chore({ rrule: 'NOT A RULE', dtstart_local: '2026-11-30T00:00', due_date: null }), '2026-12-03'))
      .toBe(false);
    expect(occursOn(chore({ rrule: 'FREQ=DAILY;DTSTART=20261130', dtstart_local: '2026-11-30T00:00' }), '2026-12-03'))
      .toBe(false);
  });
});

describe('"isn’t done yet"', () => {
  const at = (hh: number, mm = 0) => ({ date: '2026-12-04', minutes: hh * 60 + mm });

  it('tells the creator once the time has passed and the task is open', () => {
    expect(lateMessages([chore()], new Set(), at(17, 59))).toEqual([]);
    expect(lateMessages([chore()], new Set(), at(18, 0))).toEqual([
      { choreId: 'c1', date: '2026-12-04', recipient: SAM, doer: ALEX },
    ]);
  });

  it('a tick or a skip closes it', () => {
    expect(lateMessages([chore()], new Set(['c1:2026-12-04']), at(19))).toEqual([]);
  });

  it('only today’s occurrence, never a backlog', () => {
    expect(lateMessages([chore({ due_date: '2026-12-03' })], new Set(), at(19))).toEqual([]);
  });

  it('Anyone’s task names no one; the creator’s own task tells nobody', () => {
    expect(lateMessages([chore({ assignee_user_id: null })], new Set(), at(19))[0]?.doer).toBeNull();
    expect(lateMessages([chore({ assignee_user_id: SAM })], new Set(), at(19))).toEqual([]);
  });

  it('a repeating task is late on its days only', () => {
    const daily = chore({ rrule: 'FREQ=WEEKLY;BYDAY=FR', dtstart_local: '2026-11-27T00:00', due_date: null });
    expect(lateMessages([daily], new Set(), at(19))).toHaveLength(1);
    expect(lateMessages([daily], new Set(), { date: '2026-12-05', minutes: 19 * 60 })).toEqual([]);
  });
});
