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
import { MINUTE_MS, type CalendarItem, type ModuleManifest } from '@/core/modules';
import { FixedClock, instant, timeZoneId } from '@/core/time';

import { useCalendarStore } from '../components/calendarStore';
import { DayView } from '../components/DayView';
import { MemberDirectoryProvider } from '../components/members';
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
const mockSetDone = jest.fn();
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
      // A task due today (Sam's), and Monday's missed one for anyone: overdue, so it comes whatever the range.
      useItems: (range): CalendarItem[] => [
        ...(range.from <= '2027-03-17' && range.to >= '2027-03-17'
          ? [{ id: 'bins', moduleId: 'chores' as const, kind: 'task' as const, title: 'Bins', date: '2027-03-17' as typeof range.from, allDay: true, done: false, setDone: mockSetDone, memberIds: ['sam'], href: '/chore/bins' as const }]
          : []),
        { id: 'recycling', moduleId: 'chores' as const, kind: 'task' as const, title: 'Recycling', date: '2027-03-15' as typeof range.from, allDay: true, done: false, overdueSince: '2027-03-15' as typeof range.from, href: '/chore/recycling' as const },
      ],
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
  useCalendarStore.setState({ view: 'day', filters: { members: [], modules: [] }, undo: null });
});

// --- Calendar tab -------------------------------------------------------------------------------------------

describe('Calendar tab', () => {
  it('day: the week strip, all-day events and “To do” above, timed events on the timeline', async () => {
    mockRows.events = [
      eventRow('dentist', 'Dentist', { attendee_user_ids: '["alex"]' }),
      eventRow('holiday', 'School holiday', { all_day: 1, start_date: '2027-03-17', end_date: '2027-03-17', dtstart_local: null, dtend_local: null, tzid: null }),
    ];
    await show(<CalendarScreen />);
    expect(screen.getByText('Wednesday, March 17')).toBeTruthy();
    expect(screen.getByTestId('calendar-strip-2027-03-17').props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByLabelText('Wednesday, March 17, today')).toBeTruthy();
    // The timeline gets timed events only, as instants; all-day ones and tasks are listed above it.
    expect(screen.getByText('Dentist @ 2027-03-17T15:00:00.000Z')).toBeTruthy();
    expect(screen.queryByText(/School holiday @/)).toBeNull();
    expect(screen.queryByText(/Bins @/)).toBeNull();
    expect(screen.getByText('School holiday')).toBeTruthy();
    expect(screen.getByText('Whole family · all day')).toBeTruthy();
    expect(screen.getByText('To do')).toBeTruthy();
    expect(screen.getByText('2 open')).toBeTruthy();
    expect(screen.getByText('Any time · Sam')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('kit-event-calendar:dentist|2027-03-17T11:00'));
    expect(mockRouter.push).toHaveBeenCalledWith('/calendar/event/dentist');
    await fireEvent.press(screen.getByTestId('kit-background'));
    expect(mockRouter.push).toHaveBeenLastCalledWith('/calendar/event/new?start=2027-03-18T10:30');
  });

  it('day: today lists overdue tasks first, in terracotta; other days don’t', async () => {
    await show(<CalendarScreen />);
    const overdue = screen.getByText('Overdue since Mon');
    expect(overdue).toHaveStyle({ color: '#B5562F' });
    expect(screen.getByText('Recycling')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('calendar-strip-2027-03-18'));
    expect(screen.queryByText('Recycling')).toBeNull();
    expect(screen.getByText('Nothing planned this day.')).toBeTruthy();
  });

  it('day: ticking a task completes it from the calendar and offers undo', async () => {
    await show(<CalendarScreen />);
    await fireEvent.press(screen.getByTestId('calendar-task-check-bins'));
    expect(mockSetDone).toHaveBeenCalledWith(true);
    expect(screen.getByText('“Bins” done')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    expect(mockSetDone).toHaveBeenLastCalledWith(false);
  });

  it('day (D7): the baby’s summary line, a baby task to tick, and a task due by a time that someone asked for', async () => {
    const tick = jest.fn();
    const day = '2027-03-17' as CalendarItem['date'];
    const items: CalendarItem[] = [
      { id: 'ada:2027-03-17', moduleId: 'infant', kind: 'baby', summary: true, title: '6 feeds · 5 diapers', date: day, allDay: true, href: '/infant/history' },
      { id: 'drops:2027-03-17', moduleId: 'chores', kind: 'baby', title: 'Vitamin drops', date: day, allDay: true, done: false, setDone: tick, href: '/chore/drops' },
      { id: 'nappies:2027-03-17', moduleId: 'chores', kind: 'task', title: 'Buy nappies', date: day, allDay: false, start: instant('2027-03-17T22:00:00Z'), memberIds: ['alex'], askedBy: 'sam', href: '/chore/nappies' },
    ];
    await show(
      <MemberDirectoryProvider>
        <DayView items={items} shown={day} today={day} jump={0} onPick={jest.fn()} onVisibleDate={jest.fn()} onOpen={jest.fn()} onPressSlot={jest.fn()} />
      </MemberDirectoryProvider>,
    );
    expect(screen.getByText('6 feeds · 5 diapers')).toBeTruthy();
    // The summary isn't a task: "To do" counts only Buy nappies.
    expect(screen.getByText('1 open')).toBeTruthy();
    expect(screen.getByText(/^by (18:00|6:00 PM) · Alex · asked by Sam$/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('calendar-task-check-drops:2027-03-17'));
    expect(tick).toHaveBeenCalledWith(true);
    // Summaries stay off the week strip's dots and the timeline.
    expect(screen.queryByText(/6 feeds · 5 diapers @/)).toBeNull();
  });

  it('day: a strip day shows that day; swiping moves it; “+” makes an event on the shown day', async () => {
    await show(<CalendarScreen />);
    await fireEvent.press(screen.getByTestId('calendar-strip-2027-03-19'));
    expect(screen.getByText('Friday, March 19')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('calendar-new-event'));
    expect(mockRouter.push).toHaveBeenLastCalledWith('/calendar/event/new?date=2027-03-19');
    await fireEvent.press(screen.getByTestId('kit-swipe')); // the timeline moved to 21 March (New York)
    await fireEvent.press(screen.getByTestId('calendar-new-event'));
    expect(mockRouter.push).toHaveBeenLastCalledWith('/calendar/event/new?date=2027-03-21');
    await fireEvent.press(screen.getByTestId('calendar-today'));
    expect(screen.getByText('Wednesday, March 17')).toBeTruthy();
  });

  it('month: a legend puts initials to the dots; tapping a day opens it in the Day view', async () => {
    mockRows.events = [eventRow('party', 'Party', { dtstart_local: '2027-03-20T15:00', dtend_local: '2027-03-20T18:00' })];
    await show(<CalendarScreen />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Month' }));
    expect(screen.getByTestId('calendar-month')).toBeTruthy();
    const legend = screen.getByTestId('calendar-month-legend');
    expect(legend).toHaveTextContent(/Alex.*Sam.*Whole family/);
    expect(screen.getByText('Dots show whose things are on each day. Tap a day to open it.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('calendar-month.day_2027-03-20'));
    expect(useCalendarStore.getState().view).toBe('day');
    expect(screen.getByText('Saturday, March 20')).toBeTruthy();
    expect(screen.getByText('Party @ 2027-03-20T19:00:00.000Z')).toBeTruthy();
  });

  it('filters in one row: a person shows their things, “Anyone” the whole family’s, and by source', async () => {
    useCalendarStore.setState({ view: 'list' });
    mockRows.events = [eventRow('dentist', 'Dentist', { attendee_user_ids: '["alex"]' }), eventRow('party', 'Party')];
    await show(<CalendarScreen />);
    expect(screen.getByTestId('calendar-filters')).toBeTruthy();
    // Your own chip reads "Mine" and comes first.
    expect(screen.getByTestId('calendar-filter-members-alex')).toHaveTextContent(/Mine$/);
    expect(screen.getByTestId('calendar-filters')).toHaveTextContent(/Mine.*Sam.*Anyone/);
    await fireEvent.press(screen.getByTestId('calendar-filter-members-sam'));
    expect(screen.queryByText('Dentist')).toBeNull();
    expect(screen.queryByText('Party')).toBeNull();
    expect(screen.getByText('Bins')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('calendar-filter-members-anyone'));
    expect(screen.getByText('Party')).toBeTruthy();
    expect(screen.getByText('Whole family')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('calendar-filter-members-sam'));
    await fireEvent.press(screen.getByTestId('calendar-filter-members-anyone'));
    await fireEvent.press(screen.getByTestId('calendar-filter-sources-chores'));
    expect(screen.queryByText('Dentist')).toBeNull();
    expect(screen.getByText('Bins')).toBeTruthy();
  });

  it('list: the coming days with their items in their shapes, opening them', async () => {
    useCalendarStore.setState({ view: 'list' });
    mockRows.events = [
      eventRow('party', 'Party', { dtstart_local: '2027-03-20T15:00', dtend_local: '2027-03-20T18:00', attendee_user_ids: '["alex","sam"]' }),
    ];
    await show(<CalendarScreen />);
    expect(screen.getByText('Coming up')).toBeTruthy();
    expect(screen.getByTestId('list-day-2027-03-17')).toHaveTextContent(/Today, Wed, Mar 17/);
    expect(screen.getByTestId('list-day-2027-03-20')).toBeTruthy();
    expect(screen.getByText('Alex and Sam')).toBeTruthy();
    expect(screen.getByText('3:00 PM')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('calendar-item-party|2027-03-20T15:00'));
    expect(mockRouter.push).toHaveBeenCalledWith('/calendar/event/party');
  });

  it('list: empty state when nothing is planned', async () => {
    useCalendarStore.setState({ view: 'list', filters: { members: [], modules: ['calendar'] } });
    await show(<CalendarScreen />);
    expect(screen.getByText('Nothing planned')).toBeTruthy();
  });

  it('has Day, Month and List (no Week view on phones)', async () => {
    await show(<CalendarScreen />);
    expect(screen.getAllByRole('tab').map((tab) => tab.props.accessibilityLabel ?? '')).toHaveLength(3);
    expect(screen.queryByRole('tab', { name: 'Week' })).toBeNull();
    await fireEvent.press(screen.getByRole('tab', { name: 'List' }));
    expect(useCalendarStore.getState().view).toBe('list');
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

  it('loads the neighbouring weeks the month grid shows, the day’s week and on, and 30 days for the list', () => {
    expect(rangeFor('month', '2027-03-17' as never)).toEqual({ from: '2027-02-22', to: '2027-04-14' });
    expect(rangeFor('list', '2027-03-17' as never)).toEqual({ from: '2027-03-17', to: '2027-04-15' });
    expect(rangeFor('day', '2027-03-17' as never)).toEqual({ from: '2027-03-10', to: '2027-03-31' });
  });
});

// --- Event editor -------------------------------------------------------------------------------------------

describe('Event editor', () => {
  it('creates an event in the device zone with attendees, child and two reminders', async () => {
    mockParams = { date: '2027-03-20' };
    await show(<EventEditorScreen />);
    await fireEvent.changeText(screen.getByTestId('event-title'), 'Swimming');
    await fireEvent.press(screen.getByTestId('event-attendees-sam'));
    await fireEvent.press(screen.getByTestId('event-child-ada'));
    await fireEvent.press(screen.getByTestId('event-repeat-weekly'));
    await fireEvent.press(screen.getByTestId('event-reminder-1h'));
    await fireEvent.press(screen.getByTestId('event-reminder-morning'));
    // A third is refused: at most two.
    await fireEvent.press(screen.getByTestId('event-reminder-at'));
    expect(screen.getByText('That’s two, the most an item can have.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('event-save'));
    const [insert] = writesTo('INSERT INTO calendar_events');
    expect(insert?.params).toEqual(
      expect.arrayContaining([
        'Swimming',
        '2027-03-20T09:00',
        '2027-03-20T10:00',
        'America/New_York',
        '["sam"]',
        0,
        'ada',
        '[{"kind":"1h"},{"kind":"morning"}]',
        'FREQ=WEEKLY;BYDAY=SA',
      ]),
    );
    expect(mockAskPermission).toHaveBeenCalledTimes(1);
    expect(mockReplan).toHaveBeenCalled();
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('"Whole family" is picked when nobody is, and picking it clears the people', async () => {
    mockParams = { date: '2027-03-20' };
    await show(<EventEditorScreen />);
    expect(screen.getByTestId('event-attendees-whole-family')).toHaveProp('accessibilityState', expect.objectContaining({ checked: true }));
    await fireEvent.press(screen.getByTestId('event-attendees-sam'));
    expect(screen.getByTestId('event-attendees-whole-family')).toHaveProp('accessibilityState', expect.objectContaining({ checked: false }));
    await fireEvent.press(screen.getByTestId('event-attendees-whole-family'));
    await fireEvent.changeText(screen.getByTestId('event-title'), 'Party');
    await fireEvent.press(screen.getByTestId('event-save'));
    expect(writesTo('INSERT INTO calendar_events')[0]?.params).toEqual(expect.arrayContaining(['[]', 1]));
  });

  it('an event with an old single reminder says so until new reminders replace it', async () => {
    mockRows.events = [eventRow('dentist', 'Dentist', { reminder_minutes: 1440 })];
    mockParams = { id: 'dentist' };
    await show(<EventEditorScreen />);
    expect(screen.getByTestId('event-old-reminder')).toHaveTextContent(/1 day before/);
    await fireEvent.press(screen.getByTestId('event-reminder-at'));
    expect(screen.queryByTestId('event-old-reminder')).toBeNull();
    await fireEvent.press(screen.getByTestId('event-save'));
    expect(writesTo('UPDATE')).toEqual([
      { sql: 'UPDATE calendar_events SET reminders = ?, reminder_minutes = ? WHERE id = ?', params: ['[{"kind":"at"}]', null, 'dentist'] },
    ]);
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
