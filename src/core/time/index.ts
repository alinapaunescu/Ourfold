// Public API of the date & time library. Import from '@/core/time' only; the files behind it are private
// (dependency-cruiser enforces this). See README.md in this folder for which helper to use when.
export type { CalendarDate, EpochDay, Instant, LocalDateTime, TimeZoneId, WallTime } from './types';
export { TimeValueError } from './types';

export {
  addDays,
  addMinutesLocal,
  addMonthsClamped,
  addYearsClamped,
  calendarDate,
  calendarDateFromParts,
  combineLocal,
  compareDates,
  datePartsOf,
  daysInMonth,
  diffDays,
  diffMinutesLocal,
  fromEpochDay,
  isLeapYear,
  isoWeekday,
  localDateTime,
  maxDate,
  minDate,
  parseCalendarDate,
  parseLocalDateTime,
  parseWallTime,
  splitLocal,
  startOfWeek,
  toEpochDay,
  wallTime,
  wallTimeFromMinutes,
  wallTimeToMinutes,
  wholeMonthsBetween,
  type DateParts,
} from './calendarDate';

export {
  addMinutes,
  compareInstants,
  deviceTimeZone,
  durationMinutes,
  instant,
  instantFromMillis,
  instantToLocal,
  instantToMillis,
  localDateOf,
  localDayRange,
  localToInstant,
  offsetMinutesAt,
  parseInstant,
  parseTimeZoneId,
  startOfLocalDay,
  timeZoneId,
  type LocalReading,
} from './zones';

export { FixedClock, systemClock, type Clock } from './clock';
export { dayPart, isSundayEvening, type DayPart } from './dayPart';
export {
  DEFAULT_NIGHT_LOOK,
  inNightWindow,
  shouldShowNightLook,
  type NightLookInput,
  type NightLookPrefs,
} from './nightLook';

export {
  calendarDateToPickerValue,
  formatCalendarDate,
  formatCalendarDateLong,
  formatDayHeading,
  formatMonthHeading,
  formatWallTime,
  pickerValueToCalendarDate,
  pickerValueToWallTime,
  wallTimeToPickerValue,
} from './picker';

export {
  ageFromDueDateDays,
  chronologicalAgeDays,
  correctedAgeDays,
  developmentAge,
  gestationalAgeAtBirthDays,
  isPreterm,
  milestoneAge,
  type AgeBasis,
  type ChildDates,
  type DevelopmentAge,
  type MilestoneAge,
} from './age';

export {
  checkDueDate,
  dueDateFor,
  dueDateFromConception,
  dueDateFromIvfTransfer,
  dueDateFromLmp,
  gestationalAgeDays,
  pregnancyProgress,
  trimester,
  weeksAndDays,
  type DueDateCheck,
  type DueDateMethod,
  type PregnancyProgress,
} from './pregnancy';

export {
  expandDates,
  expandTimed,
  isValidRrule,
  nextDateOccurrence,
  type DateOccurrence,
  type DateSeries,
  type Override,
  type TimedOccurrence,
  type TimedSeries,
} from './recurrence';

export {
  formatAge,
  formatChildAge,
  formatDaysPastDue,
  formatDuration,
  formatGestationalAge,
  formatRelative,
  formatUntilDue,
  type Translate,
} from './format';
