// Agenda: the coming days that have something on them, day by day, from the picked day.
import { useMemo } from 'react';

import { useTranslation } from '@/core/i18n';
import { useModuleContext, type CalendarItem } from '@/core/modules';
import { formatCalendarDateLong, type CalendarDate } from '@/core/time';
import { Card, EmptyState, Text } from '@/ui';

import { itemsByDay } from '../logic/display';
import { ItemRow } from './ItemRow';

export interface AgendaViewProps {
  items: readonly CalendarItem[];
  range: { from: CalendarDate; to: CalendarDate };
}

export function AgendaView({ items, range }: AgendaViewProps) {
  const { t } = useTranslation();
  const { timeZone, clock } = useModuleContext();
  const today = clock.today(timeZone);
  const days = useMemo(
    () => [...itemsByDay(items, range.from, range.to, timeZone).entries()],
    [items, range.from, range.to, timeZone],
  );

  if (days.length === 0) {
    return <EmptyState title={t('calendar.emptyTitle')} message={t('calendar.emptyBody')} />;
  }
  return (
    <>
      {days.map(([date, dayItems]) => (
        <Card key={date} testID={`agenda-day-${date}`}>
          <Text variant="label" color={date === today ? 'primary' : 'text'}>
            {date === today ? t('calendar.todayWithDate', { date: formatCalendarDateLong(date) }) : formatCalendarDateLong(date)}
          </Text>
          {dayItems.map((item) => (
            <ItemRow key={`${item.moduleId}:${item.id}`} item={item} />
          ))}
        </Card>
      ))}
    </>
  );
}
