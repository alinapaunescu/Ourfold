// Developer tools › UI kit (D3, dev builds only): every shared component, in light and dark, to check the kit on
// a phone. Temporary: it goes when the redesigned screens use the kit. Sample text is deliberately not
// translated (R15 covers user-facing text).
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTranslation } from '@/core/i18n';
import {
  Avatar,
  Banner,
  Button,
  Card,
  ChoiceChips,
  EmptyState,
  Fab,
  GroupedList,
  ListRow,
  ModuleScreen,
  OptionCard,
  QuietCard,
  SegmentedControl,
  Sheet,
  Switch,
  Text,
  TextField,
  Timeline,
  ToggleRow,
  UndoToast,
  memberColors,
  radii,
  sizes,
  spacing,
  useTheme,
  useThemePreference,
  type ThemePreference,
} from '@/ui';

const noop = () => undefined;

export function UiKitGallery() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const preference = useThemePreference((state) => state.preference);
  const setPreference = useThemePreference((state) => state.setPreference);
  const [segment, setSegment] = useState<'chores' | 'lists'>('chores');
  const [chips, setChips] = useState<string[]>(['all']);
  const [toggle, setToggle] = useState(true);
  const [rowSwitch, setRowSwitch] = useState(false);
  const [option, setOption] = useState<'a' | 'b'>('a');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [undo, setUndo] = useState<string | null>(null);
  const [text, setText] = useState('');

  return (
    <View style={styles.wrap} testID="ui-kit">
      <Text variant="heading">{t('debug.uiKit')}</Text>
      <SegmentedControl<ThemePreference>
        segments={[
          { value: 'system', label: 'System' },
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
        ]}
        value={preference}
        onChange={setPreference}
        testID="ui-kit-theme"
      />

      <Text variant="overline" color="textMuted">
        Buttons
      </Text>
      <Button label="Primary" onPress={noop} />
      <Button label="Secondary" variant="secondary" onPress={noop} />
      <Button label="Ghost" variant="ghost" onPress={noop} />
      <Button label="Delete my account" variant="danger" onPress={noop} />
      <Button label="Disabled" onPress={noop} disabled />

      <Text variant="overline" color="textMuted">
        Cards
      </Text>
      <Card>
        <Text variant="label">Card</Text>
        <Text color="textMuted">Surface, hairline border.</Text>
      </Card>
      <Card variant="live">
        <Text variant="label">Live card</Text>
        <Text>Feed running · 12 min</Text>
      </Card>
      <QuietCard title="Quiet card">Calm notes go on a soft olive panel.</QuietCard>
      <Banner message="An info banner." />
      <Banner message="An error banner, always with words." tone="error" />

      <Text variant="overline" color="textMuted">
        Controls
      </Text>
      <SegmentedControl
        segments={[
          { value: 'chores', label: 'Chores' },
          { value: 'lists', label: 'Lists' },
        ]}
        value={segment}
        onChange={setSegment}
        testID="ui-kit-segments"
      />
      <ChoiceChips
        label="Chips (one row, scrolls sideways)"
        choices={[
          { value: 'all', label: 'Everyone' },
          { value: 'a', label: 'Alina', color: memberColors[4] },
          { value: 'b', label: 'Alex', color: memberColors[1] },
          { value: 'c', label: 'Whole family' },
          { value: 'd', label: 'Chores' },
          { value: 'e', label: 'Reminders' },
        ]}
        selected={chips}
        onToggle={(value) =>
          setChips((current) =>
            current.includes(value) ? current.filter((v) => v !== value) : [...current, value],
          )
        }
        multiple
        testID="ui-kit-chips"
      />
      <ToggleRow label="Toggle row" description="Olive when on." value={toggle} onValueChange={setToggle} />
      <TextField label="Text field" placeholder="Type here" value={text} onChangeText={setText} />
      <TextField label="With an error" value="" error="Give it a name." />
      <View accessibilityRole="radiogroup" style={styles.stack}>
        <OptionCard
          title="Option A"
          description="The chosen radio card."
          selected={option === 'a'}
          onPress={() => setOption('a')}
        />
        <OptionCard title="Option B" selected={option === 'b'} onPress={() => setOption('b')} />
      </View>

      <GroupedList label="Grouped list" action={{ label: 'Edit', onPress: noop }}>
        <ListRow icon="bell" title="Notifications" subtitle="Reminders and partner updates" onPress={noop} />
        <ListRow
          icon="lock"
          title="App lock"
          trailing={<Switch value={rowSwitch} onValueChange={setRowSwitch} accessibilityLabel="App lock" />}
        />
        <ListRow icon="timer" tint="accent" title="Feed running" subtitle="Started 09:40" onPress={noop} />
        <ListRow variant="link" title="Invite someone" onPress={noop} />
        <ListRow variant="danger" title="Leave family" onPress={noop} />
      </GroupedList>

      <Text variant="overline" color="textMuted">
        Timeline and avatars
      </Text>
      <Timeline
        items={[
          { key: '1', date: '09:40', text: 'Fed, left side', color: memberColors[4] },
          { key: '2', date: '07:15', text: 'Nappy changed', color: memberColors[1] },
          { key: '3', date: 'Tue 1 Dec', text: 'Vaccination' },
        ]}
      />
      <View style={styles.row}>
        {['Alina', 'Alex', 'Sam', 'Robin', 'Kit', 'Lee'].map((name, index) => (
          <Avatar key={name} name={name} color={memberColors[index] ?? null} />
        ))}
        <Avatar name="Former member" color={null} />
      </View>

      <EmptyState
        icon="household"
        title="Nothing due today"
        message="An empty state with an icon."
        action={{ label: 'Add a chore', onPress: noop }}
      />

      <Text variant="overline" color="textMuted">
        Sheet, undo toast and Fab
      </Text>
      <Button label="Open the sheet" variant="secondary" onPress={() => setSheetOpen(true)} />
      <Button label="Show the undo toast" variant="secondary" onPress={() => setUndo('Feed logged')} />
      <View style={[styles.stage, { borderColor: colors.border }]}>
        <Fab accessibilityLabel="Log something" onPress={noop} />
        <UndoToast
          message={undo}
          undoLabel="Undo"
          onUndo={() => setUndo(null)}
          onDismiss={() => setUndo(null)}
        />
      </View>

      <Text variant="overline" color="textMuted">
        Module screen
      </Text>
      <View style={[styles.module, { borderColor: colors.border }]}>
        <ModuleScreen
          title="Chores"
          subtitle="2 due today · 1 overdue"
          isTabRoot={false}
          back={{ label: 'Home', onPress: noop }}
          edges={[]}
          fab={{ accessibilityLabel: 'Add a chore', onPress: noop }}
        >
          <GroupedList label="Today">
            <ListRow icon="chores" title="Bins" subtitle="Alex · Big" onPress={noop} />
            <ListRow icon="chores" title="Laundry" subtitle="Alina · Small" onPress={noop} />
          </GroupedList>
        </ModuleScreen>
      </View>

      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="A sheet"
        action={{ label: 'Done', onPress: () => setSheetOpen(false) }}
      >
        <Text color="textMuted">Closes on back, a swipe down or a tap outside.</Text>
        <Button label="Close" onPress={() => setSheetOpen(false)} />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  stack: { gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  stage: { height: sizes.fab * 4, borderWidth: 1, borderRadius: radii.card, overflow: 'hidden' },
  module: { height: sizes.fab * 8, borderWidth: 1, borderRadius: radii.card, overflow: 'hidden' },
});
