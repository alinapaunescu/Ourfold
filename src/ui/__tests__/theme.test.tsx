import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import {
  contrastRatio,
  displayMemberColor,
  memberColors,
  NightTheme,
  palette,
  resolveScheme,
  typography,
  useTheme,
  useThemePreference,
  type ColorScheme,
} from '../theme';

const schemes: ColorScheme[] = ['light', 'dark', 'night'];

describe('contrastRatio', () => {
  it('matches the WCAG reference values', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBe(1);
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2);
    expect(contrastRatio('#ffffff', '#777777')).toBe(contrastRatio('#777777', '#FFFFFF'));
  });

  it('rejects anything but #RRGGBB', () => {
    expect(() => contrastRatio('#FFF', '#000000')).toThrow('Not a #RRGGBB colour');
  });
});

describe('approved palette contrast (D1)', () => {
  it.each(schemes)('text reads at 4.5:1 on background and surface (%s)', (scheme) => {
    const c = palette[scheme];
    expect(contrastRatio(c.text, c.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(c.text, c.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it.each<ColorScheme>(['light', 'dark'])('muted text reads at 4.5:1 on background (%s)', (scheme) => {
    expect(contrastRatio(palette[scheme].textMuted, palette[scheme].background)).toBeGreaterThanOrEqual(4.5);
  });

  it('muted text reads at 3:1 on the night background', () => {
    expect(contrastRatio(palette.night.textMuted, palette.night.background)).toBeGreaterThanOrEqual(3);
  });

  it.each(schemes)('text on olive reads at 4.5:1 (%s)', (scheme) => {
    expect(contrastRatio(palette[scheme].primaryText, palette[scheme].primary)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(schemes)('the undo toast reads at 4.5:1 (%s)', (scheme) => {
    const c = palette[scheme];
    expect(contrastRatio(c.inverseText, c.inverseSurface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(c.inversePrimary, c.inverseSurface)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(schemes)('the danger button and the terracotta Fab read at 3:1 (%s)', (scheme) => {
    const c = palette[scheme];
    expect(contrastRatio(c.primaryText, c.danger)).toBeGreaterThanOrEqual(4.5);
    // The Fab holds only a bold icon: 3:1 is the non-text contrast minimum.
    expect(contrastRatio(c.primaryText, c.accent)).toBeGreaterThanOrEqual(3);
  });

  it('every scheme has the same tokens', () => {
    const keys = Object.keys(palette.light).sort();
    expect(Object.keys(palette.dark).sort()).toEqual(keys);
    expect(Object.keys(palette.night).sort()).toEqual(keys);
    expect(keys).toEqual(
      expect.arrayContaining(['accentSoft', 'primarySoft', 'switchThumb', 'inverseSurface', 'inverseText']),
    );
  });

  it('the night set has no white anywhere', () => {
    expect(Object.values(palette.night).map((hex) => hex.toUpperCase())).not.toContain('#FFFFFF');
  });
});

describe('typography', () => {
  it('uses one Figtree family per weight and never fontWeight (Android ignores it for custom fonts)', () => {
    for (const style of Object.values(typography)) {
      expect(style.fontFamily).toMatch(/^Figtree-/);
      expect(style).not.toHaveProperty('fontWeight');
    }
  });
});

describe('member colours', () => {
  it('has slate instead of clay', () => {
    expect(memberColors).toContain('#607D8B');
    expect(memberColors).not.toContain('#C9845B');
    expect(memberColors).toHaveLength(6);
  });

  it('shows a stored clay as slate, in any case, and leaves the rest alone', () => {
    expect(displayMemberColor('#C9845B')).toBe('#607D8B');
    expect(displayMemberColor('#c9845b')).toBe('#607D8B');
    expect(displayMemberColor('#3E8E7E')).toBe('#3E8E7E');
    expect(displayMemberColor(null)).toBeNull();
  });
});

describe('resolveScheme', () => {
  it.each([
    [false, 'system', 'dark', 'dark'],
    [false, 'system', 'light', 'light'],
    [false, 'system', null, 'light'],
    [false, 'system', 'unspecified', 'light'],
    [false, 'light', 'dark', 'light'],
    [false, 'dark', 'light', 'dark'],
    [true, 'light', 'light', 'night'],
    [true, 'system', 'dark', 'night'],
  ] as const)('night %s, preference %s, system %s → %s', (night, preference, system, expected) => {
    expect(resolveScheme(night, preference, system)).toBe(expected);
  });
});

function SchemeProbe({ testID }: { testID: string }) {
  const { scheme, colors } = useTheme();
  return <Text testID={testID}>{`${scheme} ${colors.background}`}</Text>;
}

describe('useTheme', () => {
  afterEach(() => {
    useThemePreference.setState({ preference: 'system' });
  });

  it('follows the person’s preference and is forced to night inside NightTheme', async () => {
    useThemePreference.getState().setPreference('dark');
    await render(
      <>
        <SchemeProbe testID="outside" />
        <NightTheme>
          <SchemeProbe testID="inside" />
        </NightTheme>
      </>,
    );

    expect(screen.getByTestId('outside')).toHaveTextContent(`dark ${palette.dark.background}`);
    expect(screen.getByTestId('inside')).toHaveTextContent(`night ${palette.night.background}`);
  });
});
