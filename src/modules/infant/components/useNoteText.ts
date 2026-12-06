// Words for a note (D10): who wrote or edited it, when, its numbers ("4.9 kg · 56 cm", "+0.5 kg since Nov 13")
// and who the notes are shared with. Names come from the family's members; someone no longer in the family is
// left out rather than guessed.
import { useMembers, type Member } from '@/core/family/repo';
import { useTranslation } from '@/core/i18n';
import { useModuleContext, useToday } from '@/core/modules';
import { formatCalendarDate, localDateOf, type CalendarDate } from '@/core/time';

import { formatCm, formatKg } from '../logic/growth';
import type { ChildNote } from '../logic/notes';

export function useNoteText() {
  const { t } = useTranslation();
  const { familyId, userId, timeZone } = useModuleContext();
  const today = useToday();
  const { rows: members } = useMembers(familyId);

  const member = (userIdOf: string | null): Member | null =>
    userIdOf === null ? null : (members.find((m) => m.user_id === userIdOf) ?? null);
  const nameOf = (userIdOf: string | null): string | null => member(userIdOf)?.display_name ?? null;
  const partners = members.filter((m) => m.user_id !== userId && m.display_name);
  const partner = partners.map((m) => m.display_name).join(', ');

  const day = (date: CalendarDate) =>
    date === today ? t('infant.notes.today') : formatCalendarDate(date);

  return {
    t,
    member,
    nameOf,
    /** "Alex" (or every other adult, joined), or '' when the parent is alone in the family. */
    partner,
    kind: (note: Pick<ChildNote, 'kind'>) => t(`infant.notes.kinds.${note.kind}`),
    day,
    written: (note: ChildNote) => day(localDateOf(note.createdAt, timeZone)),
    /** "4.9 kg · 56 cm", "4.9 kg" or "56 cm"; '' without numbers. */
    numbers: (values: { weightG: number | null; lengthMm: number | null }) =>
      [
        values.weightG !== null
          ? t('infant.notes.weightValue', { kg: formatKg(values.weightG) })
          : null,
        values.lengthMm !== null
          ? t('infant.notes.lengthValue', { cm: formatCm(values.lengthMm) })
          : null,
      ]
        .filter((part): part is string => part !== null)
        .join(' · '),
    /** "+0.5 kg since Nov 13" / "−0.2 kg since …". */
    change: (deltaG: number, since: CalendarDate) =>
      t('infant.notes.change', {
        change: `${deltaG >= 0 ? '+' : '−'}${formatKg(Math.abs(deltaG))}`,
        date: day(since),
      }),
  };
}
