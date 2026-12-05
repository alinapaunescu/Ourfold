// Smoke tests (R29) for the Calendar screens and contributions. Only the boundaries are doubles (R30): PowerSync
// (query results by table, recorded writes), the router, and calendar-kit's timeline (Reanimated worklets can't
// run in Jest; its stand-in renders the events it gets and exposes the callbacks). The repo, logic, the month
// grid (react-native-calendars) and the other components are the real ones.
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ModulesContext, type ModulesValue } from '@/core/modules/context';
import { MINUTE_MS, type ModuleManifest } from '@/core/modules';
import { FixedClock, instant, timeZoneId } from '@/core/time';

import { useCalendarStore } from '../components/calendarStore';
import { NextUpCard, useNextUpRank } from '../components/NextUpCard';
import { overrideId } from '../logic/edit';
import { calendarManifest } from '../manifest';
import CalendarScreen, { rangeFor } from '../screens/CalendarScreen';
import EventEditorScreen from '../screens/EventEditorScreen';

// --- boundaries -------------------------------------------------------------------------------------------

type Rows = Record<'events' | 'overrides' | 'members', unknown[]>;
let mockRows: Rows;
let mockStoredOverride: Record<string, unknown> | null = null;
const mockCalls: { sql: string; params: unknown[] }[] = [];

function mockRecord(sql: string, params: unknown[] = []) {
  mockCalls.push({ sql: sql.replace(/\s+/g, ' ').trim(), params });
  return Promise.resolve({});
}

function mockRowsFor(sql: string): unknown[] {
  if (sql.includes('FROM calendar_event_overrides')) return mockRows.overrides;
  if (sql.includes('FROM calendar_events')) return mockRows.events;
  if (sql.includes('FROM family_members')) return mockRows.members;
  return [];
}

jest.mock('@powersync/react', () => {
  const tx = {
    execute: (sql: string, params?: unknown[]) => mockRecord(sql, params),
    getOptional: async (sql: string, params?: unknown[]) => {
      await mockRecord(sql, params);
      return mockStoredOverride;
    },
  };
  const db = {
    execute: (sql: string, params?: unknown[]) => mockRecord(sql, params),
    writeTransaction: async (callback: (t: typeof tx) => Promise<unknown>) => callback(tx),
  };
  return {
    useQuery: (sql: string) => ({ data: mockRowsFor(sql), isLoading: false, error: undefined }),
    usePowerSync: () => db,
  };
});

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn() };
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  useIsFocused: () => true,
}));

const mockReplan = jest.fn();
const mockAskPermission = jest.fn(async () => true);
jest.mock('@/core/notifications', () => ({
  requestReplan: () => mockReplan(),
  ensureNotificationPermission: () => mockAskPermission(),
}));

jest.mock('@howljs/calendar-kit', () => {
  const { createElement, Fragment } = jest.requireActual<typeof import('react')>('react');
  const { Pressable, Text } = jest.requireActual<typeof import('react-native')>('react-native');
  type MockProps = {
    children?: import('react').ReactNode;
    events?: { id: string; title?: string; start: { date?: string; dateTime?: string } }[];
    onPressEvent?: (event: { id: string }) => void;
    onPressBackground?: (slot: { dateTime: string }) => void;
    onDateChanged?: (iso: string) => void;
  };
  function CalendarContainer(props: MockProps) {
    return createElement(
      Fragment,
      null,
      (props.events ?? []).map((event) =>
        createElement(
          Pressable,
          { key: event.id, testID: `kit-event-${event.id}`, onPress: () => props.onPressEvent?.(event) },
          createElement(Text, null, `${event.title ?? ''} @ ${event.start.dateTime ?? event.start.date ?? ''}`),
        ),
      ),
      createElement(Pressable, {
        testID: 'kit-background',
        onPress: () => props.onPressBackground?.({ dateTime: '2027-03-18T14:40:00.000Z' }),
      }),
      createElement(Pressable, {
        testID: 'kit-swipe',
        onPress: () => props.onDateChanged?.('2027-03-21T22:00:00.000Z'),
      }),
      props.children,
    );
  }
  return { CalendarContainer, CalendarHeader: () => null, CalendarBody: () => null };
});

// --- fixtures ---------------------------------------------------------------------------------------------

const NY = timeZoneId('America/New_York');
const clock = new FixedClock(instant('2027-03-17T13:30:00Z')); // Wednesday 17 March, 09:30 in New York

const choresSource: ModuleManifest = {
  id: 'chores',
  nameKey: 'chores.name',
  descriptionKey: 'chores.description',
  icon: 'chores',
  category: 'household',
  scope: 'family',
  routeGroup: '/chore',
  calendarSources: [
    {
      id: 'chores',
      useItems: (range) =>
        range.from <= '2027-03-17' && range.to >= '2027-03-17'
          ? [{ id: 'bins', moduleId: 'chores', title: 'Bins', date: range.from < '2027-03-17' ? ('2027-03-17' as typeof range.from) : range.from, allDay: true, memberIds: ['sam'], href: '/chore/bins' }]
          : [],
    },
  ],
  tables: [],
  sensitive: false,
};

const ctxValue: ModulesValue = {
  registry: [calendarManifest, choresSource],
  states: [],
  enabled: new Set(['calendar', 'chores']),
  enabledManifests: [calendarManifest, choresSource],
  ctx: {
    userId: 'alex',
    familyId: 'fam',
    children: [{ id: 'ada', name: 'Ada', birthDate: null, dueDate: null }],
    clock,
    timeZone: NY,
    enabledModules: new Set(['calendar', 'chores']),
  },
  isLoading: false,
  writes: { setEnabled: jest.fn(), setHiddenForMe: jest.fn(), applyChanges: jest.fn() },
};

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

function Wrapper({ children }: { children: ReactNode }) {
  return (
    <GestureHandlerRootView>
      <SafeAreaProvider initialMetrics={metrics}>
        <ModulesContext.Provider value={ctxValue}>{children}</ModulesContext.Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
const show = (ui: ReactElement) => render(ui, { wrapper: Wrapper });

function eventRow(id: string, title: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    source_module: 'calendar',
    title,
    notes: null,
    location: null,
    all_day: 0,
    start_date: null,
    end_date: null,
    dtstart_local: '2027-03-17T11:00',
    dtend_local: '2027-03-17T12:00',
    tzid: 'America/New_York',
    rrule: null,
    attendee_user_ids: '[]',
    child_id: null,
    color: null,
    reminder_minutes: null,
    ...extra,
  };
}

const members = [
  { id: 'm1', user_id: 'alex', role: 'owner', display_name: 'Alex', color: '#3E8E7E' },
  { id: 'm2', user_id: 'sam', role: 'adult', display_name: 'Sam', color: '#C9845B' },
];

const writesTo = (prefix: string) => mockCalls.filter((c) => c.sql.startsWith(prefix));

beforeEach(() => {
  jest.clearAllMocks();
  mockCalls.length = 0;
  mockParams = {};
  mockStoredOverride = null;
  mockRows = { events: [], overrides: [], members };
  useCalendarStore.setState({ view: 'month', filters: { members: [], modules: [] }, undo: null });
});

// --- Calendar tab -------------------------------------------------------------------------------------------

describe('Calendar tab', () => {
  it('month: the picked day lists events and other modules’ items, merged', async () => {
    mockRows.events = [eventRow('dentist', 'Dentist', { attendee_user_ids: '["alex"]' })];
    await show(<CalendarScreen />);
    expect(screen.getByTestId('calendar-month')).toBeTruthy();
    expect(await screen.findByText('Dentist')).toBeTruthy();
    expect(screen.getByText('Bins')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('calendar-item-dentist|2027-03-17T11:00'));
    expect(mockRouter.push).toHaveBeenCalledWith('/calendar/event/dentist');
  });

  it('filters by member (whole-family items stay) and by source', async () => {
    mockRows.events = [eventRow('dentist', 'Dentist', { attendee_user_ids: '["alex"]' }), eventRow('party', 'Party')];
    await show(<CalendarScreen />);
    await fireEvent.press(screen.getByTestId('calendar-filter-members-sam'));
    expect(screen.queryByText('Dentist')).toBeNull();
    expect(screen.getByText('Party')).toBeTruthy();
    expect(screen.getByText('Bins')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('calendar-filter-members-sam'));
    await fireEvent.press(screen.getByTestId('calendar-filter-sources-chores'));
    expect(screen.queryByText('Dentist')).toBeNull();
    expect(screen.getByText('Bins')).toBeTruthy();
  });

  it('agenda: shows the coming days, or the empty state', async () => {
    useCalendarStore.setState({ view: 'agenda' });
    mockRows.events = [eventRow('party', 'Party', { dtstart_local: '2027-03-20T15:00', dtend_local: '2027-03-20T18:00' })];
    await show(<CalendarScreen />);
    expect(screen.getByTestId('agenda-day-2027-03-20')).toBeTruthy();
    expect(screen.getByText('Party')).toBeTruthy();
  });

  it('agenda: empty state when nothing is planned', async () => {
    useCalendarStore.setState({ view: 'agenda', filters: { members: [], modules: ['calendar'] } });
    await show(<CalendarScreen />);
    expect(screen.getByText('Nothing planned')).toBeTruthy();
  });

  it('week: events go to the timeline as instants; tapping opens them; an empty slot starts a new event', async () => {
    useCalendarStore.setState({ view: 'week' });
    mockRows.events = [eventRow('dentist', 'Dentist')];
    await show(<CalendarScreen />);
    expect(screen.getByTestId('calendar-week')).toBeTruthy();
    expect(screen.getByText('Dentist @ 2027-03-17T15:00:00.000Z')).toBeTruthy();
    expect(screen.getByText('Bins @ 2027-03-17')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('kit-event-calendar:dentist|2027-03-17T11:00'));
    expect(mockRouter.push).toHaveBeenCalledWith('/calendar/event/dentist');
    await fireEvent.press(screen.getByTestId('kit-background'));
    expect(mockRouter.push).toHaveBeenLastCalledWith('/calendar/event/new?start=2027-03-18T10:30');
  });

  it('switches views and makes a new event on the picked day', async () => {
    await show(<CalendarScreen />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Day' }));
    expect(screen.getByTestId('calendar-day')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('kit-swipe')); // the timeline moved to 21 March (New York)
    await fireEvent.press(screen.getByTestId('calendar-new-event'));
    expect(mockRouter.push).toHaveBeenLastCalledWith('/calendar/event/new?date=2027-03-21');
  });

  it('shows the editor’s undo after a delete', async () => {
    const undo = jest.fn();
    useCalendarStore.getState().offerUndo('“Dentist” deleted', undo);
    await show(<CalendarScreen />);
    expect(screen.getByText('“Dentist” deleted')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    expect(undo).toHaveBeenCalled();
    expect(useCalendarStore.getState().undo).toBeNull();
  });

  it('loads the neighbouring weeks the month grid shows', () => {
    expect(rangeFor('month', '2027-03-17' as never)).toEqual({ from: '2027-02-22', to: '2027-04-14' });
    expect(rangeFor('agenda', '2027-03-17' as never)).toEqual({ from: '2027-03-17', to: '2027-04-15' });
    expect(rangeFor('day', '2027-03-17' as never)).toEqual({ from: '2027-03-10', to: '2027-03-31' });
  });
});

// --- Event editor -------------------------------------------------------------------------------------------

describe('Event editor', () => {
  it('creates an event in the device zone with attendees, child and reminder', async () => {
    mockParams = { date: '2027-03-20' };
    await show(<EventEditorScreen />);
    await fireEvent.changeText(screen.getByTestId('event-title'), 'Swimming');
    await fireEvent.press(screen.getByTestId('event-attendees-sam'));
    await fireEvent.press(screen.getByTestId('event-child-ada'));
    await fireEvent.press(screen.getByTestId('event-repeat-weekly'));
    await fireEvent.press(screen.getByTestId('event-reminder-30'));
    await fireEvent.press(screen.getByTestId('event-save'));
    const [insert] = writesTo('INSERT INTO calendar_events');
    expect(insert?.params).toEqual(
      expect.arrayContaining(['Swimming', '2027-03-20T09:00', '2027-03-20T10:00', 'America/New_York', '["sam"]', 'ada', 30, 'FREQ=WEEKLY;BYDAY=SA']),
    );
    expect(mockAskPermission).toHaveBeenCalledTimes(1);
    expect(mockReplan).toHaveBeenCalled();
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('needs a title', async () => {
    await show(<EventEditorScreen />);
    await fireEvent.press(screen.getByTestId('event-save'));
    expect(screen.getByText('Give the event a title.')).toBeTruthy();
    expect(writesTo('INSERT')).toEqual([]);
    expect(mockAskPermission).not.toHaveBeenCalled();
  });

  it('a slot from the timeline prefills the start; all day hides the times', async () => {
    mockParams = { start: '2027-03-18T10:30' };
    await show(<EventEditorScreen />);
    expect(screen.getAllByText('Time')).toHaveLength(2);
    await fireEvent(screen.getByTestId('event-all-day'), 'valueChange', true);
    expect(screen.queryAllByText('Time')).toHaveLength(0);
    await fireEvent.changeText(screen.getByTestId('event-title'), 'Trip');
    await fireEvent.press(screen.getByTestId('event-save'));
    expect(writesTo('INSERT INTO calendar_events')[0]?.params).toEqual(expect.arrayContaining(['Trip', 1, '2027-03-18']));
  });

  it('edits a one-off event field by field, and notes another zone', async () => {
    mockRows.events = [eventRow('dentist', 'Dentist', { tzid: 'Europe/Bucharest', dtstart_local: '2027-03-17T18:00', dtend_local: '2027-03-17T19:00' })];
    mockParams = { id: 'dentist' };
    await show(<EventEditorScreen />);
    expect(screen.getByText(/Planned in Europe\/Bucharest/)).toBeTruthy();
    expect(screen.queryByTestId('event-scope')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('event-location'), 'Clinic');
    await fireEvent.press(screen.getByTestId('event-save'));
    expect(writesTo('UPDATE')).toEqual([{ sql: 'UPDATE calendar_events SET location = ? WHERE id = ?', params: ['Clinic', 'dentist'] }]);
  });

  it('a repeating event opened from one occurrence edits only that occurrence by default', async () => {
    mockRows.events = [eventRow('swim', 'Swimming', { dtstart_local: '2027-03-06T09:00', dtend_local: '2027-03-06T10:00', rrule: 'FREQ=WEEKLY' })];
    mockParams = { id: 'swim', occurrence: '2027-03-20T09:00' };
    await show(<EventEditorScreen />);
    expect(screen.getByTestId('event-scope')).toBeTruthy();
    expect(screen.queryByTestId('event-repeat')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('event-title'), 'Swimming (Grandma)');
    await fireEvent.press(screen.getByTestId('event-save'));
    const insert = writesTo('INSERT INTO calendar_event_overrides')[0];
    expect(insert?.params.slice(0, 4)).toEqual([overrideId('swim', '2027-03-20T09:00'), 'fam', 'swim', '2027-03-20T09:00']);
    expect(insert?.params).toContain('Swimming (Grandma)');
    expect(writesTo('UPDATE calendar_events')).toEqual([]);
  });

  it('“All events” edits the series instead', async () => {
    mockRows.events = [eventRow('swim', 'Swimming', { dtstart_local: '2027-03-06T09:00', dtend_local: '2027-03-06T10:00', rrule: 'FREQ=WEEKLY' })];
    mockParams = { id: 'swim', occurrence: '2027-03-20T09:00' };
    await show(<EventEditorScreen />);
    await fireEvent.press(screen.getByRole('tab', { name: 'All events' }));
    expect(screen.getByTestId('event-repeat')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('event-title'), 'Swim club');
    await fireEvent.press(screen.getByTestId('event-save'));
    expect(writesTo('UPDATE calendar_events')).toEqual([{ sql: 'UPDATE calendar_events SET title = ? WHERE id = ?', params: ['Swim club', 'swim'] }]);
    expect(writesTo('INSERT')).toEqual([]);
  });

  it('deleting one occurrence cancels it and offers undo on the calendar', async () => {
    mockRows.events = [eventRow('swim', 'Swimming', { dtstart_local: '2027-03-06T09:00', dtend_local: '2027-03-06T10:00', rrule: 'FREQ=WEEKLY' })];
    mockParams = { id: 'swim', occurrence: '2027-03-20T09:00' };
    await show(<EventEditorScreen />);
    await fireEvent.press(screen.getByTestId('event-delete'));
    expect(writesTo('INSERT INTO calendar_event_overrides')[0]?.params).toEqual(expect.arrayContaining([1]));
    expect(useCalendarStore.getState().undo?.message).toBe('“Swimming” on Sat, Mar 20 removed');
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('deleting a whole event soft-deletes it; undo restores it', async () => {
    mockRows.events = [eventRow('dentist', 'Dentist')];
    mockParams = { id: 'dentist' };
    await show(<EventEditorScreen />);
    await fireEvent.press(screen.getByTestId('event-delete'));
    expect(writesTo('UPDATE calendar_events')[0]?.sql).toBe('UPDATE calendar_events SET deleted_at = ? WHERE id = ?');
    await act(async () => {
      await useCalendarStore.getState().undo?.undo();
    });
    expect(writesTo('UPDATE calendar_events')[1]?.params).toEqual([null, 'dentist']);
  });

  it('a deleted event or a cancelled occurrence shows “deleted”', async () => {
    mockParams = { id: 'gone' };
    await show(<EventEditorScreen />);
    expect(screen.getByText('This event was deleted.')).toBeTruthy();
  });

  it('opens an occurrence with its stored change', async () => {
    mockRows.events = [eventRow('swim', 'Swimming', { dtstart_local: '2027-03-06T09:00', dtend_local: '2027-03-06T10:00', rrule: 'FREQ=WEEKLY' })];
    mockRows.overrides = [
      {
        id: overrideId('swim', '2027-03-20T09:00'),
        event_id: 'swim',
        original_occurrence: '2027-03-20T09:00',
        cancelled: 0,
        title: 'Moved swim',
        notes: null,
        location: null,
        start_date: null,
        end_date: null,
        dtstart_local: '2027-03-20T11:00',
        dtend_local: '2027-03-20T12:00',
        attendee_user_ids: null,
      },
    ];
    mockParams = { id: 'swim', occurrence: '2027-03-20T09:00' };
    await show(<EventEditorScreen />);
    expect(screen.getByDisplayValue('Moved swim')).toBeTruthy();
  });
});

// --- Today --------------------------------------------------------------------------------------------------

describe('Next up', () => {
  it('lists what’s next today and tomorrow and ranks itself', async () => {
    mockRows.events = [
      eventRow('dentist', 'Dentist', { dtstart_local: '2027-03-17T10:00', dtend_local: '2027-03-17T11:00' }),
      eventRow('party', 'Party', { dtstart_local: '2027-03-18T15:00', dtend_local: '2027-03-18T18:00' }),
    ];
    await show(<NextUpCard />);
    expect(screen.getByText('Dentist')).toBeTruthy();
    expect(screen.getByText(/^Today at 10:00/)).toBeTruthy();
    expect(screen.getByText(/^Tomorrow at 3:00/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('next-up-party'));
    expect(mockRouter.push).toHaveBeenCalledWith('/calendar/event/party');
    const { result } = await renderHook(() => useNextUpRank(ctxValue.ctx), { wrapper: Wrapper });
    expect(result.current).toEqual({ tier: 3, soonest: instant('2027-03-17T14:00:00Z') });
  });

  it('hides itself with nothing coming', async () => {
    const { result } = await renderHook(() => useNextUpRank(ctxValue.ctx), { wrapper: Wrapper });
    expect(result.current).toBeNull();
  });

  // Today stays mounted for hours. The React Compiler memoizes a `clock.now()` read in render on `clock` alone, so
  // "now" has to come from useNow's ticking state (jest compiles with the compiler, like Metro).
  describe('as time passes', () => {
    const appStateDescriptor = Object.getOwnPropertyDescriptor(AppState, 'currentState');
    const tick = async () => {
      await act(async () => {
        jest.advanceTimersByTime(MINUTE_MS);
      });
    };

    beforeEach(() => {
      jest.useFakeTimers();
      // In the app, JS runs while the app is in the foreground (React Native's jest mock has no state here).
      Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true, writable: true });
    });

    afterEach(() => {
      jest.useRealTimers();
      if (appStateDescriptor) Object.defineProperty(AppState, 'currentState', appStateDescriptor);
      clock.set('2027-03-17T13:30:00Z');
    });

    it('drops what has ended and moves to the next day at midnight', async () => {
      mockRows.events = [
        eventRow('dentist', 'Dentist', { dtstart_local: '2027-03-17T10:00', dtend_local: '2027-03-17T11:00' }),
        eventRow('swim', 'Swim', { dtstart_local: '2027-03-19T09:00', dtend_local: '2027-03-19T10:00' }),
      ];
      await show(<NextUpCard />);
      expect(screen.getByText('Dentist')).toBeTruthy();
      expect(screen.queryByText('Swim')).toBeNull(); // the day after tomorrow

      clock.set('2027-03-17T15:05:00Z'); // 11:05 in New York: the dentist is over
      await tick();
      expect(screen.queryByText('Dentist')).toBeNull();

      clock.set('2027-03-18T04:30:00Z'); // 00:30 on Thursday: Friday's swim is now tomorrow
      await tick();
      expect(screen.getByText('Swim')).toBeTruthy();
      expect(screen.getByText(/^Tomorrow at 9:00/)).toBeTruthy();
    });

    it('moves up to coming up (tier 3) once something starts within 3 hours', async () => {
      clock.set('2027-03-17T11:30:00Z'); // 07:30 in New York
      mockRows.events = [eventRow('swim', 'Swim')]; // 11:00 to 12:00 today
      const { result } = await renderHook(() => useNextUpRank(ctxValue.ctx), { wrapper: Wrapper });
      expect(result.current?.tier).toBe(4); // 3 h 30 away: good to know

      clock.set('2027-03-17T12:15:00Z'); // 08:15
      await tick();
      expect(result.current).toEqual({ tier: 3, soonest: instant('2027-03-17T15:00:00Z') });
    });
  });
});

// --- Manifest -----------------------------------------------------------------------------------------------

describe('manifest', () => {
  it('is always on, with its tables, source, Today card and reminders', async () => {
    expect(calendarManifest.scope).toBe('always-on');
    expect(calendarManifest.tables).toEqual(['calendar_events', 'calendar_event_overrides']);
    // No open database (signed out / starting): no reminders, no crash.
    await expect(calendarManifest.notifications?.(ctxValue.ctx)).resolves.toEqual([]);
  });
});
