// The Home tab (D4, ourfold-home.html): every module that's on, as one row with a live line and no badges, in the
// person's own order. The pinned one says "In your tab bar" and opens that tab; the others push their screen.
// Edit reorders (drag, or "Move up" / "Move down" for screen readers). Home is never empty: "Add or remove
// modules" is always there.
import { useIsFocused, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useActiveFamily, useChildren, useMembers } from '@/core/family/repo';
import { useTranslation } from '@/core/i18n';
import { usePrefs } from '@/core/prefs';
import {
  Avatar,
  GroupedList,
  ListRow,
  QuietCard,
  ReorderableList,
  Screen,
  ScreenHeader,
  Text,
  spacing,
} from '@/ui';

import { useModules } from '../context';
import { moveHomeRow, planHomeRows } from '../home';
import { useHomeNotice, useOpenModule, usePinning } from '../pinning';
import type { ModuleContext, ModuleManifest } from '../types';

/** "Sam", "Sam and Alex", "Sam, Alex and Robin". */
function useJoinedNames(names: readonly string[]): string {
  const { t } = useTranslation();
  if (names.length <= 1) return names[0] ?? '';
  return t('home.names', { rest: names.slice(0, -1).join(', '), last: names.at(-1) });
}

function HomeRowItem({
  manifest,
  ctx,
  pinned,
  onOpen,
}: {
  manifest: ModuleManifest;
  ctx: ModuleContext;
  pinned: boolean;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  // One component per module, so each module's hook is always called in the same place.
  const line = manifest.homeRow?.useLine(ctx) ?? null;
  return (
    <ListRow
      title={t(manifest.nameKey)}
      {...(line ? { subtitle: line } : {})}
      {...(pinned ? { tag: t('home.inTabBar') } : {})}
      icon={manifest.icon}
      onPress={onOpen}
      testID={`home-row-${manifest.id}`}
    />
  );
}

export default function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const focused = useIsFocused();
  const { enabledManifests, ctx } = useModules();
  const { prefs, setPrefs } = usePrefs();
  const { tab } = usePinning();
  const openModule = useOpenModule();
  const notice = useHomeNotice((state) => state.notice);
  const setNotice = useHomeNotice((state) => state.setNotice);
  const [editing, setEditing] = useState(false);

  const { family } = useActiveFamily(ctx.userId);
  const familyId = family?.id ?? ctx.familyId;
  const { rows: members } = useMembers(familyId);
  const { rows: children } = useChildren(familyId);
  const adults = members.filter((m) => m.role !== 'caregiver');
  const names = useJoinedNames(
    [...adults.map((m) => m.display_name ?? ''), ...children.map((c) => c.name)].filter((n) => n.length > 0),
  );

  // The quiet line is for this visit only.
  useEffect(() => {
    if (!focused && notice !== null) setNotice(null);
  }, [focused, notice, setNotice]);

  const rows = useMemo(() => planHomeRows(enabledManifests, prefs.homeOrder), [enabledManifests, prefs.homeOrder]);
  const items = rows.map((manifest) => ({ id: manifest.id, manifest }));

  const move = (from: number, to: number) => {
    void setPrefs({ homeOrder: moveHomeRow(rows.map((m) => m.id), from, to) });
  };

  return (
    <Screen edges={['top']} testID="home-screen">
      <ScreenHeader
        title={t('tabs.home')}
        {...(names ? { subtitle: names } : {})}
        right={
          adults.length > 0 ? (
            <View style={styles.avatars}>
              {adults.slice(0, 3).map((m) => (
                <Avatar key={m.user_id} name={m.display_name ?? ''} color={m.color} />
              ))}
            </View>
          ) : undefined
        }
        testID="home-header"
      />
      {notice ? (
        <QuietCard testID="home-notice">
          <Text>{notice}</Text>
        </QuietCard>
      ) : null}
      {rows.length > 0 ? (
        <GroupedList
          {...(rows.length > 1
            ? {
                action: {
                  label: editing ? t('home.done') : t('home.edit'),
                  accessibilityLabel: editing ? t('home.doneA11y') : t('home.editA11y'),
                  onPress: () => setEditing((e) => !e),
                },
              }
            : {})}
          testID="home-modules"
        >
          {editing ? (
            <ReorderableList
              items={items}
              renderItem={({ manifest }) => (
                <ListRow title={t(manifest.nameKey)} icon={manifest.icon} testID={`home-edit-${manifest.id}`} />
              )}
              labels={({ manifest }) => ({
                handle: t('home.reorder', { name: t(manifest.nameKey) }),
                moveUp: t('home.moveUp'),
                moveDown: t('home.moveDown'),
              })}
              onMove={move}
              testID="home-order"
            />
          ) : (
            rows.map((manifest) => (
              <HomeRowItem
                key={manifest.id}
                manifest={manifest}
                ctx={ctx}
                pinned={tab?.id === manifest.id}
                onOpen={() => openModule(manifest.id)}
              />
            ))
          )}
        </GroupedList>
      ) : null}
      <GroupedList>
        <ListRow
          title={t('home.manage')}
          icon="settings"
          onPress={() => router.push('/settings/modules')}
          testID="home-manage"
        />
      </GroupedList>
    </Screen>
  );
}

const styles = StyleSheet.create({
  avatars: { flexDirection: 'row', gap: spacing.xxs },
});
