// The Chores screen (D11, ourfold-home.html "Chores"): the pinned tab, or /chore from Home (one component, G13), on
// the shared ModuleScreen. Title and one line ("3 for you today"), the "Whose" chips (Everyone, Mine, each other
// member, Anyone), then Overdue · Today · This week · Later · Any time · Done. A tick on the left, who on the right,
// effort as dots, Undo for 6 seconds floating over the list, and "+" for the task editor Calendar uses too.
// A missed repeating chore is one overdue row with "Skip this time": it moves on, with no credit to anyone.
// When both parents tick the same chore, the first tick wins and the other phone reads "Alex did this at 2:02 PM".
import { useIsFocused, useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { useTranslation } from '@/core/i18n';
import { useIsTabRoot, useModuleContext, useToday } from '@/core/modules';
import { formatWallTime, instantToLocal, parseInstant } from '@/core/time';
import { ChoiceChips, EmptyState, GroupedList, ModuleScreen, useUndoOffers, type Choice } from '@/ui';

import { ChoreRow } from '../components/ChoreRow';
import { useTakeChoreUndo } from '../components/choreUndo';
import { useMemberDirectory } from '../components/members';
import { occurrenceKey } from '../logic/completion';
import {
  canSkip,
  countForYou,
  GROUP_ORDER,
  groupChores,
  WHOSE_ALL,
  WHOSE_ANYONE,
  type GroupKey,
  type Whose,
} from '../logic/groups';
import type { DueChore } from '../logic/occurrences';
import { useChoresForDate, useChoreWrites, type Chore } from '../repo';

const GROUP_LABELS: Record<GroupKey, string> = {
  overdue: 'chores.chores.overdue',
  today: 'chores.chores.today',
  week: 'chores.chores.thisWeek',
  later: 'chores.chores.later',
  anytime: 'chores.chores.anytime',
  done: 'chores.chores.doneGroup',
};

export default function ChoresScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const focused = useIsFocused();
  const isTabRoot = useIsTabRoot();
  const { userId, timeZone } = useModuleContext();
  const today = useToday();
  const plan = useChoresForDate(today);
  const writes = useChoreWrites();
  const { members, byId } = useMemberDirectory();
  const [whose, setWhose] = useState<Whose>(WHOSE_ALL);
  const undo = useUndoOffers({ undoLabel: t('chores.undo'), undoAvailable: t('common.undoAvailable') });
  // "Skipped this time" from the editor, with Undo, when the parent comes back here.
  useTakeChoreUndo(focused, undo.show);

  const groups = groupChores(plan, plan.chores, plan.closed, whose, today, timeZone);
  const factOf = (entry: DueChore<Chore>) => plan.closed.get(occurrenceKey(entry.chore.id, entry.date));

  // Someone no longer in the family reads "a former member" (D12).
  const nameOf = (id: string | null) =>
    id === null ? t('chores.chores.someone') : (byId.get(id)?.name ?? t('family.formerMember')) || t('family.unnamed');
  const closedLine = (entry: DueChore<Chore>): string | null => {
    const fact = factOf(entry);
    if (!fact) return null;
    const mine = fact.by === userId;
    if (fact.skipped) return mine ? t('chores.chores.skippedByYou') : t('chores.chores.skippedBy', { name: nameOf(fact.by) });
    const at = fact.at ? parseInstant(fact.at) : null;
    if (at === null) return mine ? t('chores.chores.doneShort') : t('chores.chores.didThis', { name: nameOf(fact.by) });
    const time = formatWallTime(instantToLocal(at, timeZone).time);
    return mine ? t('chores.chores.doneAt', { time }) : t('chores.chores.didThisAt', { name: nameOf(fact.by), time });
  };

  const toggle = async (entry: DueChore<Chore>) => {
    const { chore, date } = entry;
    if (entry.done) {
      const wasSkipped = factOf(entry)?.skipped === true;
      await writes.setChoreCompleted(chore.id, date, false);
      undo.show(
        t(wasSkipped ? 'chores.chores.unskippedToast' : 'chores.chores.notDoneToast', { title: chore.title }),
        async () => {
          await writes.setChoreCompleted(chore.id, date, true, { skip: wasSkipped });
        },
      );
      return;
    }
    // Already closed on this phone (the partner's tick or skip synced first): the first one wins.
    if ((await writes.tickOccurrence(chore.id, date)) === 'none') return;
    undo.show(t('chores.chores.doneToast', { title: chore.title }), async () => {
      await writes.setChoreCompleted(chore.id, date, false);
    });
  };
  const skip = async ({ chore, date }: DueChore<Chore>) => {
    if ((await writes.skipOccurrence(chore.id, date)) === 'none') return;
    undo.show(t('chores.chores.skippedToast', { title: chore.title }), async () => {
      await writes.setChoreCompleted(chore.id, date, false);
    });
  };
  const remove = async (chore: Chore) => {
    await writes.deleteChore(chore.id);
    undo.show(t('chores.chores.deletedToast', { title: chore.title }), () => writes.restoreChore(chore.id));
  };

  const others = members.filter((member) => member.userId !== userId);
  const choices: Choice<Whose>[] = [
    { value: WHOSE_ALL, label: t('chores.whose.all') },
    { value: userId, label: t('chores.whose.mine') },
    ...others.map((member) => ({
      value: member.userId,
      label: t('chores.whose.member', { name: member.name || t('chores.chores.someone') }),
      color: member.color,
    })),
    { value: WHOSE_ANYONE, label: t('chores.whose.anyone') },
  ];

  const forYou = countForYou(plan, userId);
  const subtitle = forYou > 0 ? t('chores.screen.forYou', { count: forYou }) : t('chores.screen.nothingForYou');
  const shown = GROUP_ORDER.filter((key) => groups[key].length > 0);

  const body = (() => {
    if (plan.isLoading) return null;
    if (plan.chores.length === 0) {
      return (
        <EmptyState
          icon="chores"
          title={t('chores.chores.emptyTitle')}
          message={t('chores.chores.emptyBody')}
          testID="chores-empty"
        />
      );
    }
    if (shown.length === 0) {
      return <EmptyState title={t('chores.chores.nothingHere')} message={t('chores.chores.tapPlus')} testID="chores-none" />;
    }
    return shown.map((key) => (
      <GroupedList key={key} label={t(GROUP_LABELS[key])} testID={`chores-${key}`}>
        {groups[key].map((entry) => {
          const fact = factOf(entry);
          const skippable = canSkip(entry, today);
          return (
            <ChoreRow
              key={`${entry.chore.id}:${entry.date}`}
              entry={entry}
              group={key}
              assignee={entry.chore.assigneeUserId ? (byId.get(entry.chore.assigneeUserId) ?? null) : null}
              closedLine={entry.done ? closedLine(entry) : null}
              skipped={entry.done && fact?.skipped === true}
              canSkip={skippable}
              onToggle={() => void toggle(entry)}
              onEdit={() => router.push(`/chore/${entry.chore.id}` as Href)}
              onDelete={() => void remove(entry.chore)}
              onSkip={() => void skip(entry)}
            />
          );
        })}
      </GroupedList>
    ));
  })();

  return (
    <ModuleScreen
      title={t('chores.name')}
      subtitle={subtitle}
      isTabRoot={isTabRoot}
      chips={
        plan.chores.length > 0 ? (
          <ChoiceChips
            label={t('chores.whose.label')}
            choices={choices}
            selected={[whose]}
            onToggle={setWhose}
            testID="chores-whose"
          />
        ) : null
      }
      fab={{
        accessibilityLabel: t('chores.chores.add'),
        icon: 'plus',
        onPress: () => router.push('/chore/new' as Href),
        testID: 'chores-fab',
      }}
      overlay={undo.toast}
      edges={isTabRoot ? ['top'] : ['bottom']}
      testID="chores-screen"
    >
      {body}
    </ModuleScreen>
  );
}
