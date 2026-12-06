// Smoke tests for the D3 UI kit: each component renders, carries its accessibility role and label, and calls back.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, BackHandler, Pressable, StyleSheet, Text as RNText } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  Avatar,
  Card,
  ChoiceChips,
  Fab,
  GroupedList,
  initialColor,
  ListRow,
  ModuleScreen,
  OptionCard,
  QuietCard,
  ScreenHeader,
  Sheet,
  Switch,
  Timeline,
  UndoToast,
  memberColors,
  onMemberColor,
  palette,
  sizes,
  spacing,
  UndoOfferProvider,
  useInlineUndo,
  useUndoOffers,
  useUndoToastLift,
} from '..';

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

function flat(style: unknown) {
  return StyleSheet.flatten(style as Parameters<typeof StyleSheet.flatten>[0]) ?? {};
}

afterEach(() => {
  useUndoToastLift.setState({ lift: 0 });
});

describe('Card', () => {
  it('has a border by default and none when quiet or live', async () => {
    await render(
      <>
        <Card testID="plain">
          <RNText>a</RNText>
        </Card>
        <Card variant="quiet" testID="quiet">
          <RNText>b</RNText>
        </Card>
        <Card variant="live" testID="live">
          <RNText>c</RNText>
        </Card>
        <QuietCard title="Note">Calm words</QuietCard>
      </>,
    );
    expect(flat(screen.getByTestId('plain').props.style).borderWidth).toBeGreaterThan(0);
    expect(flat(screen.getByTestId('quiet').props.style)).toMatchObject({
      backgroundColor: palette.light.primarySoft,
    });
    expect(flat(screen.getByTestId('quiet').props.style).borderWidth).toBeUndefined();
    expect(flat(screen.getByTestId('live').props.style).backgroundColor).toBe(palette.light.accentSoft);
    expect(screen.getByText('Calm words')).toBeTruthy();
  });
});

describe('Switch', () => {
  it('is a labelled switch in the theme colours', async () => {
    const onValueChange = jest.fn();
    await render(<Switch value={false} onValueChange={onValueChange} accessibilityLabel="App lock" testID="sw" />);
    const control = screen.getByRole('switch', { name: 'App lock' });
    expect(control.props.thumbTintColor ?? control.props.thumbColor).toBe(palette.light.switchThumb);
    await fireEvent(screen.getByTestId('sw'), 'valueChange', true);
    expect(onValueChange).toHaveBeenCalledWith(true);
  });
});

describe('ChoiceChips', () => {
  it('is one row that scrolls sideways', async () => {
    const onToggle = jest.fn();
    await render(
      <ChoiceChips
        label="Whose"
        choices={[
          { value: 'a', label: 'Alina' },
          { value: 'b', label: 'Alex' },
        ]}
        selected={['a']}
        onToggle={onToggle}
        testID="whose"
      />,
    );
    expect(screen.getByTestId('whose').props.horizontal).toBe(true);
    expect(screen.getByRole('radio', { name: 'Alina' }).props.accessibilityState).toMatchObject({ selected: true });
    await fireEvent.press(screen.getByRole('radio', { name: 'Alex' }));
    expect(onToggle).toHaveBeenCalledWith('b');
  });
});

describe('GroupedList and ListRow', () => {
  it('shows the label, rows and the action; rows announce their subline', async () => {
    const edit = jest.fn();
    const open = jest.fn();
    await render(
      <GroupedList label="Family" action={{ label: 'Edit', onPress: edit }}>
        <ListRow icon="bell" title="Notifications" subtitle="Reminders" onPress={open} />
        <ListRow icon="lock" title="App lock" trailing={<RNText>switch</RNText>} />
        <ListRow variant="danger" title="Leave family" onPress={open} />
      </GroupedList>,
    );
    expect(screen.getByText('Family')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Edit' }));
    expect(edit).toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Notifications, Reminders' }));
    expect(open).toHaveBeenCalledTimes(1);
    // A row with a trailing control isn't a button itself.
    expect(screen.queryByRole('button', { name: 'App lock' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Leave family' })).toBeTruthy();
  });

  it('link rows are links', async () => {
    await render(<ListRow variant="link" title="Invite someone" onPress={jest.fn()} />);
    expect(screen.getByRole('link', { name: 'Invite someone' })).toBeTruthy();
  });
});

describe('ScreenHeader', () => {
  it('shows a back button only when given one', async () => {
    const back = jest.fn();
    await render(<ScreenHeader title="Chores" subtitle="2 due" back={{ label: 'Home', onPress: back }} />);
    expect(screen.getByRole('header', { name: 'Chores' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Home' }));
    expect(back).toHaveBeenCalled();

    await render(<ScreenHeader title="Chores" />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('Fab and UndoToast', () => {
  it('the Fab moves up while an undo toast shows, and back when it goes', async () => {
    const onUndo = jest.fn();
    function Stage({ message }: { message: string | null }) {
      return (
        <SafeAreaProvider initialMetrics={metrics}>
          <Fab accessibilityLabel="Add a chore" onPress={jest.fn()} />
          <UndoToast message={message} undoLabel="Undo" onUndo={onUndo} onDismiss={jest.fn()} />
        </SafeAreaProvider>
      );
    }
    await render(<Stage message={null} />);
    const fabBottom = () => flat(screen.getByRole('button', { name: 'Add a chore' }).props.style).bottom;
    expect(fabBottom()).toBe(spacing.lg);

    await screen.rerender(<Stage message="Feed logged" />);
    await fireEvent(screen.getByTestId('undo-toast'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 56 } },
    });
    expect(fabBottom()).toBe(spacing.lg + 56 + spacing.sm);
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    expect(onUndo).toHaveBeenCalled();

    await screen.rerender(<Stage message={null} />);
    expect(fabBottom()).toBe(spacing.lg);
  });
});

describe('screen Undo (D9)', () => {
  function Card() {
    const inline = useInlineUndo('Undo', 'card-undo');
    return (
      <>
        <Pressable accessibilityRole="button" accessibilityLabel="Tick" onPress={() => inline.show('Chore done', undo)} />
        {inline.element}
      </>
    );
  }
  const undo = jest.fn();
  function Stage({ withScreen }: { withScreen: boolean }) {
    const offers = useUndoOffers({ undoLabel: 'Undo', undoAvailable: 'Undo available.' });
    return (
      <SafeAreaProvider initialMetrics={metrics}>
        {withScreen ? (
          <UndoOfferProvider show={offers.show}>
            <Card />
          </UndoOfferProvider>
        ) : (
          <Card />
        )}
        {offers.toast}
      </SafeAreaProvider>
    );
  }

  beforeEach(() => undo.mockClear());

  it('a card inside a screen offer hands its Undo to the floating toast, announced once', async () => {
    const spoken = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await render(<Stage withScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Tick' }));
    expect(screen.queryByTestId('card-undo')).toBeNull();
    expect(screen.getByTestId('screen-undo')).toBeTruthy();
    expect(spoken).toHaveBeenCalledWith('Chore done. Undo available.');
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    expect(undo).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('screen-undo')).toBeNull();
    spoken.mockRestore();
  });

  it('without a screen offer the card draws its own line', async () => {
    await render(<Stage withScreen={false} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Tick' }));
    expect(screen.getByTestId('card-undo')).toBeTruthy();
    expect(screen.queryByTestId('screen-undo')).toBeNull();
  });

  it('a toast with nothing to undo only says what happened', async () => {
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <UndoToast message="Saved" undoLabel="Undo" onDismiss={jest.fn()} />
      </SafeAreaProvider>,
    );
    expect(screen.getByText('Saved')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });
});

describe('OptionCard', () => {
  it('is a radio with its state', async () => {
    const onPress = jest.fn();
    await render(<OptionCard title="Weekly" description="Every Monday" selected onPress={onPress} />);
    const radio = screen.getByRole('radio', { name: 'Weekly, Every Monday' });
    expect(radio.props.accessibilityState).toMatchObject({ selected: true });
    await fireEvent.press(radio);
    expect(onPress).toHaveBeenCalled();
  });
});

describe('Timeline', () => {
  it('reads each line as date and text', async () => {
    await render(<Timeline items={[{ key: '1', date: '09:40', text: 'Fed, left side' }]} />);
    expect(screen.getByLabelText('09:40, Fed, left side')).toBeTruthy();
  });
});

describe('Avatar', () => {
  it('shows the initial and is read as the name', async () => {
    await render(<Avatar name="alina" color={memberColors[0]} />);
    expect(screen.getByText('A')).toBeTruthy();
    expect(screen.getByLabelText('alina')).toBeTruthy();
  });

  it('uses ink on colours where white does not read, and white otherwise', () => {
    expect(initialColor('#C2A23A')).toBe(onMemberColor.dark); // ochre
    expect(initialColor('#5B7FC9')).toBe(onMemberColor.light); // blue
    expect(initialColor('not a colour')).toBe(onMemberColor.light);
  });
});

describe('Sheet', () => {
  it('shows its title and content, and Android back closes it', async () => {
    const remove = jest.fn();
    let onBack: Parameters<typeof BackHandler.addEventListener>[1] | undefined;
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
      onBack = handler;
      return { remove };
    });
    const onClose = jest.fn();
    await render(
      <Sheet open onClose={onClose} title="Add to list" action={{ label: 'Done', onPress: onClose }}>
        <RNText>Milk</RNText>
      </Sheet>,
    );
    expect(screen.getByText('Add to list')).toBeTruthy();
    expect(screen.getByText('Milk')).toBeTruthy();
    let handled: boolean | null | undefined;
    await act(async () => {
      handled = onBack?.({} as Parameters<NonNullable<typeof onBack>>[0]);
    });
    expect(handled).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);
    jest.restoreAllMocks();
  });
});

describe('ModuleScreen', () => {
  function renderScreen(isTabRoot: boolean, back = jest.fn()) {
    return render(
      <SafeAreaProvider initialMetrics={metrics}>
        <ModuleScreen
          title="Chores"
          subtitle="2 due today"
          isTabRoot={isTabRoot}
          back={{ label: 'Home', onPress: back }}
          fab={{ accessibilityLabel: 'Add a chore', onPress: jest.fn() }}
        >
          <RNText>Body</RNText>
        </ModuleScreen>
      </SafeAreaProvider>,
    );
  }

  it('from Home: back to Home, title, body and an olive Fab', async () => {
    const back = jest.fn();
    await renderScreen(false, back);
    await fireEvent.press(screen.getByRole('button', { name: 'Home' }));
    expect(back).toHaveBeenCalled();
    expect(screen.getByText('2 due today')).toBeTruthy();
    expect(screen.getByText('Body')).toBeTruthy();
    const fab = screen.getByRole('button', { name: 'Add a chore' });
    expect(flat(fab.props.style).backgroundColor).toBe(palette.light.primary);
    expect(flat(fab.props.style).width).toBe(sizes.fab);
  });

  it('as the pinned tab: no back button', async () => {
    await renderScreen(true);
    expect(screen.queryByRole('button', { name: 'Home' })).toBeNull();
  });
});
