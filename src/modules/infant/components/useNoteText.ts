// Words for a note (D10): who wrote or edited it, when, its numbers ("4.9 kg · 56 cm", "+0.5 kg since Nov 13", in
// the person's units since D12)
// and who the notes are shared with. Names come from the family's members; someone no longer in the family reads
// "a former member" (D12).
import { useMembers, type Member } from '@/core/family/repo';
import { memberDisplayName } from '@/core/family/formerMember';
import { useTranslation } from '@/core/i18n';
import { useUnits } from '@/core/prefs';
import { useModuleContext, useToday } from '@/core/modules';
import { formatCalendarDate, localDateOf, type CalendarDate } from '@/core/time';

import type { ChildNote } from '../logic/notes';

export function useNoteText() {
  const { t } = useTranslation();
  const { familyId, userId, timeZone } = useModuleContext();
  const today = useToday();
  const { rows: members } = useMembers(familyId);
  const units = useUnits();

  const member = (userIdOf: string | null): Member | null =>
    userIdOf === null ? null : (members.find((m) => m.user_id === userIdOf) ?? null);
  /** "Alex", or "a former member" for someone no longer in the family (D12); null without a user. */
  const nameOf = (userIdOf: string | null): string | null =>
    userIdOf === null
      ? null
      : memberDisplayName(members, userIdOf, { former: t('family.formerMember'), unnamed: '' }) || null;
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
        values.weightG !== null ? units.weight(values.weightG) : null,
        values.lengthMm !== null ? units.length(values.lengthMm) : null,
      ]
        .filter((part): part is string => part !== null)
        .join(' · '),
    /** "+0.5 kg since Nov 13" / "−0.2 kg since …". */
    change: (deltaG: number, since: CalendarDate) =>
      t('infant.notes.change', {
        change: units.weightChange(deltaG),
        date: day(since),
      }),
  };
}
