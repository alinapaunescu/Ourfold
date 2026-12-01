// How an item's time reads in lists: "All day", or "9:00 AM – 10:00 AM" in the viewer's zone.
import { useCallback } from 'react';

import { useTranslation } from '@/core/i18n';
import { useModuleContext, type CalendarItem } from '@/core/modules';
import { formatCalendarDateLong, formatWallTime, instantToLocal } from '@/core/time';

export function useItemWhen(): (item: CalendarItem) => string {
  const { t } = useTranslation();
  const { timeZone } = useModuleContext();
  return useCallback(
    (item: CalendarItem) => {
      if (item.allDay || !item.start) {
        return item.endDate
          ? t('calendar.untilDate', { date: formatCalendarDateLong(item.endDate) })
          : t('calendar.allDay');
      }
      const start = instantToLocal(item.start, timeZone);
      if (!item.end || item.end === item.start) return formatWallTime(start.time);
      const end = instantToLocal(item.end, timeZone);
      const endText =
        end.date === start.date
          ? formatWallTime(end.time)
          : `${formatCalendarDateLong(end.date)} ${formatWallTime(end.time)}`;
      return t('calendar.timeRange', { start: formatWallTime(start.time), end: endText });
    },
    [t, timeZone],
  );
}
