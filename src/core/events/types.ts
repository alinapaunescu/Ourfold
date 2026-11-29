// Every cross-module event (§5: modules talk only through core/events and core entities). Add new events here;
// payloads carry ids and dates only, never names, notes or health details (R31).
import type { CalendarDate } from '@/core/time';
import type { ModuleId } from '@/core/modules/types';

export type AppEvent =
  | { type: 'module.enabled'; moduleId: ModuleId }
  | { type: 'module.disabled'; moduleId: ModuleId }
  | { type: 'pregnancy.birthRecorded'; pregnancyId: string; childId: string }
  | { type: 'pregnancy.ended'; pregnancyId: string }
  | { type: 'cycle.periodLogged'; date: CalendarDate }
  | {
      type: 'household.choreCompleted';
      choreId: string;
      occurrenceDate: CalendarDate;
      userId: string;
    }
  | { type: 'infant.careEventLogged'; careEventId: string; childId: string; careType: string };

export type AppEventType = AppEvent['type'];

/** The event with a given `type`. */
export type EventOf<T extends AppEventType> = Extract<AppEvent, { type: T }>;
