// App icons (D2, ADR 010): Phosphor for the common glyphs, Ourfold's own drawn glyphs (./icons/drawn.ts) for
// what Phosphor lacks. Both sit on a 24 grid: `regular` is a 1.5 stroke, `bold` 2.25, and `fill` is for the
// selected tab and anything running. Icons are decorative: the button or row around them carries the label.
//
// Phosphor icons come through ./icons/phosphor.js, one file per icon, so the app bundles only the ones it uses.
import { Platform, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Icon as PhosphorIcon } from 'phosphor-react-native';

import {
  ArrowCounterClockwiseIcon,
  ArrowsClockwiseIcon,
  ArrowsLeftRightIcon,
  BabyIcon,
  BathtubIcon,
  BellIcon,
  BowlFoodIcon,
  CalendarBlankIcon,
  CalendarCheckIcon,
  CaretLeftIcon,
  CaretRightIcon,
  ChartLineIcon,
  CheckIcon,
  CheckSquareIcon,
  ClockCounterClockwiseIcon,
  CloudSlashIcon,
  DotsThreeIcon,
  DotsThreeVerticalIcon,
  DropIcon,
  ExportIcon,
  FileTextIcon,
  FootprintsIcon,
  HeartIcon,
  HouseIcon,
  ListBulletsIcon,
  ListChecksIcon,
  LockIcon,
  MagnifyingGlassIcon,
  NoteIcon,
  PaletteIcon,
  PillIcon,
  PlantIcon,
  PlusIcon,
  PushPinIcon,
  QuestionIcon,
  RepeatIcon,
  RulerIcon,
  ShareNetworkIcon,
  ShieldCheckIcon,
  ShoppingCartIcon,
  SignOutIcon,
  SlidersHorizontalIcon,
  SparkleIcon,
  SquaresFourIcon,
  SuitcaseSimpleIcon,
  SunHorizonIcon,
  ThermometerIcon,
  TimerIcon,
  UserPlusIcon,
  WaveformIcon,
} from './icons/phosphor';
import { drawnGlyphs, type DrawnGlyph, type DrawnGlyphName, type DrawnPart } from './icons/drawn';
import { sizes, useTheme, type ColorToken } from './theme';

const phosphorIcons = {
  today: SunHorizonIcon,
  calendar: CalendarBlankIcon,
  home: HouseIcon,
  settings: SlidersHorizontalIcon,
  plus: PlusIcon,
  baby: BabyIcon,
  development: PlantIcon,
  household: ListChecksIcon,
  handoff: ArrowsLeftRightIcon,
  medication: PillIcon,
  temperature: ThermometerIcon,
  solids: BowlFoodIcon,
  bath: BathtubIcon,
  note: NoteIcon,
  growth: RulerIcon,
  history: ClockCounterClockwiseIcon,
  chart: ChartLineIcon,
  timer: TimerIcon,
  period: DropIcon,
  kicks: FootprintsIcon,
  contractions: WaveformIcon,
  appointment: CalendarCheckIcon,
  arrived: SparkleIcon,
  lock: LockIcon,
  invite: UserPlusIcon,
  sync: ArrowsClockwiseIcon,
  offline: CloudSlashIcon,
  undo: ArrowCounterClockwiseIcon,
  bell: BellIcon,
  // D10: notes (pin to the top, the health kind, the search field).
  pin: PushPinIcon,
  heart: HeartIcon,
  search: MagnifyingGlassIcon,
  back: CaretLeftIcon,
  chev: CaretRightIcon,
  check: CheckIcon,
  chores: ListChecksIcon,
  lists: ListBulletsIcon,
  // D11: a repeating chore, and the three kinds of list (shopping, to-do, packing).
  repeat: RepeatIcon,
  cart: ShoppingCartIcon,
  todo: CheckSquareIcon,
  bag: SuitcaseSimpleIcon,
  modules: SquaresFourIcon,
  shield: ShieldCheckIcon,
  palette: PaletteIcon,
  help: QuestionIcon,
  doc: FileTextIcon,
  signOut: SignOutIcon,
  // Each platform's own convention (G12).
  more: Platform.select({ ios: DotsThreeIcon, default: DotsThreeVerticalIcon }),
  share: Platform.select({ ios: ExportIcon, default: ShareNetworkIcon }),
} as const satisfies Record<string, PhosphorIcon>;

type PhosphorName = keyof typeof phosphorIcons;
export type IconName = PhosphorName | DrawnGlyphName;
export type IconWeight = 'regular' | 'bold' | 'fill';

export const iconNames = [...Object.keys(phosphorIcons), ...Object.keys(drawnGlyphs)] as IconName[];

export interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  colorToken?: ColorToken;
  weight?: IconWeight;
  /** The colour behind a filled drawn glyph, which its inner details are cut out in. Defaults to surface. */
  knockout?: string;
}

const strokeWidths: Record<IconWeight, number> = { regular: 1.5, bold: 2.25, fill: 1.5 };

function isDrawn(name: IconName): name is DrawnGlyphName {
  return Object.hasOwn(drawnGlyphs, name);
}

export function Icon({ name, size = sizes.icon, color, colorToken = 'text', weight = 'regular', knockout }: IconProps) {
  const { colors } = useTheme();
  const ink = color ?? colors[colorToken];

  if (isDrawn(name)) {
    return (
      <DrawnIcon
        glyph={drawnGlyphs[name]}
        size={size}
        ink={ink}
        knockout={knockout ?? colors.surface}
        weight={weight}
      />
    );
  }

  const Glyph = phosphorIcons[name];
  // Phosphor's props don't take the accessibility flags, so a wrapper hides the icon from screen readers.
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants">
      <Glyph size={size} color={ink} weight={weight} />
    </View>
  );
}

interface DrawnIconProps {
  glyph: DrawnGlyph;
  size: number;
  ink: string;
  knockout: string;
  weight: IconWeight;
}

// Mirrors the design's renderer (docs/design/ourfold-icons.html): the fill shapes go under the outline, and
// with them the inner details switch to the background colour so they read as cut-outs.
function DrawnIcon({ glyph, size, ink, knockout, weight }: DrawnIconProps) {
  const filled = weight === 'fill' && glyph.fill !== undefined;
  const strokeWidth = strokeWidths[weight];

  function part(p: DrawnPart, key: string) {
    const colour = filled && p.inner ? knockout : ink;
    return (
      <Path
        key={key}
        d={p.d}
        fill={p.dot ? colour : 'none'}
        stroke={p.dot ? 'none' : colour}
        {...(p.dasharray === undefined ? {} : { strokeDasharray: p.dasharray })}
        {...(p.transform === undefined ? {} : { transform: p.transform })}
      />
    );
  }

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessible={false}
      importantForAccessibility="no"
    >
      {filled ? glyph.fill?.map((p, i) => <Path key={`f${i}`} d={p.d} fill={ink} stroke={ink} />) : null}
      {glyph.parts.map((p, i) => part(p, `p${i}`))}
    </Svg>
  );
}
