// Ourfold's own glyphs for what Phosphor lacks, copied from docs/design/ourfold-icons.html (the `I` object).
// 24 × 24 grid, drawn with round caps and joins (src/ui/Icon.tsx). Generated once from the design; edit by hand.
//   parts: the outline. `dot` parts are filled, not stroked. `inner` parts are the details that are cut out
//          of the filled shape (drawn in the background colour) when the glyph is filled.
//   fill:  the shapes filled under the outline for the `fill` weight. A glyph without them never fills.

export interface DrawnPart {
  d: string;
  dot?: true;
  inner?: true;
  dasharray?: string;
  transform?: string;
}

export interface DrawnGlyph {
  parts: readonly DrawnPart[];
  fill?: readonly DrawnPart[];
}

export const drawnGlyphs = {
  track: {
    parts: [
      { d: 'M3.5 18.5 9 12.5l4 3.5 7.5-9' },
      { d: 'M7.2 12.5a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0z' },
      { d: 'M11.2 16a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0z' },
      { d: 'M18.7 7a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0z' },
    ],
    fill: [
      { d: 'M7.2 12.5a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0z' },
      { d: 'M11.2 16a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0z' },
      { d: 'M18.7 7a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0z' },
    ],
  },
  family: {
    parts: [
      { d: 'M5 7.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0z' },
      { d: 'M14 7.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0z' },
      { d: 'M10.1 13a1.9 1.9 0 1 0 3.8 0a1.9 1.9 0 1 0 -3.8 0z' },
      { d: 'M3 19.5c0-3 2-5.5 4.5-5.5 1 0 1.8.3 2.5.8M21 19.5c0-3-2-5.5-4.5-5.5-1 0-1.8.3-2.5.8M9 20.5a3 3 0 0 1 6 0' },
    ],
    fill: [
      { d: 'M5 7.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0z' },
      { d: 'M14 7.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0z' },
      { d: 'M10.1 13a1.9 1.9 0 1 0 3.8 0a1.9 1.9 0 1 0 -3.8 0z' },
    ],
  },
  cycle: {
    parts: [
      { d: 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0 -16 0z', dasharray: '0.01 3.59' },
      { d: 'M9.7 4a2.3 2.3 0 1 0 4.6 0a2.3 2.3 0 1 0 -4.6 0z', dot: true },
    ],
    fill: [
      { d: 'M8.5 12a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0z' },
    ],
  },
  pregnancy: {
    parts: [
      { d: 'M12 3c3.9 0 7 5.2 7 10.2A7 7 0 0 1 5 13.2C5 8.2 8.1 3 12 3z' },
      { d: 'M9.4 14a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0z', inner: true },
    ],
    fill: [
      { d: 'M12 3c3.9 0 7 5.2 7 10.2A7 7 0 0 1 5 13.2C5 8.2 8.1 3 12 3z' },
    ],
  },
  fairshare: {
    parts: [
      { d: 'M3 14.5h18' },
      { d: 'M12 14.5 9 20h6z' },
      { d: 'M4 11.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0z' },
      { d: 'M15 11.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0z' },
    ],
    fill: [
      { d: 'M4 11.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0z' },
      { d: 'M15 11.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0z' },
      { d: 'M12 14.5 9 20h6z' },
    ],
  },
  feed: {
    parts: [
      { d: 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0 -16 0z' },
      { d: 'M12 4v16' },
    ],
  },
  feedLeft: {
    parts: [
      { d: 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0 -16 0z' },
      { d: 'M12 4v16' },
      { d: 'M12 4a8 8 0 0 0 0 16z', dot: true },
    ],
  },
  feedRight: {
    parts: [
      { d: 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0 -16 0z' },
      { d: 'M12 4v16' },
      { d: 'M12 4a8 8 0 0 1 0 16z', dot: true },
    ],
  },
  bottle: {
    parts: [
      { d: 'M8.5 9.5h7V19a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2z' },
      { d: 'M7.5 9.5h9' },
      { d: 'M10.5 9.5v-3a1.5 1.5 0 0 1 3 0v3' },
      { d: 'M8.5 13.5h3M8.5 16.5h3', inner: true },
    ],
    fill: [
      { d: 'M8.5 9.5h7V19a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2z' },
    ],
  },
  sleep: {
    parts: [
      { d: 'M19.5 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 10 10z' },
      { d: 'M15 3.5h3l-3 3.5h3' },
    ],
    fill: [
      { d: 'M19.5 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 10 10z' },
    ],
  },
  diaper: {
    parts: [
      { d: 'M3.5 7.5h17V10a8.5 9 0 0 1-17 0z' },
      { d: 'M7 7.5V11M17 7.5V11', inner: true },
    ],
    fill: [
      { d: 'M3.5 7.5h17V10a8.5 9 0 0 1-17 0z' },
    ],
  },
  diaperWet: {
    parts: [
      { d: 'M3.5 7.5h17V10a8.5 9 0 0 1-17 0z' },
      { d: 'M12 10.5c1.1 1.3 1.8 2.3 1.8 3.2a1.8 1.8 0 0 1-3.6 0c0-.9.7-1.9 1.8-3.2z', inner: true },
    ],
    fill: [
      { d: 'M3.5 7.5h17V10a8.5 9 0 0 1-17 0z' },
    ],
  },
  diaperDirty: {
    parts: [
      { d: 'M3.5 7.5h17V10a8.5 9 0 0 1-17 0z' },
      { d: 'M10.1 12.8a1.9 1.9 0 1 0 3.8 0a1.9 1.9 0 1 0 -3.8 0z', dot: true, inner: true },
    ],
    fill: [
      { d: 'M3.5 7.5h17V10a8.5 9 0 0 1-17 0z' },
    ],
  },
  pump: {
    parts: [
      { d: 'M6 3.5h12l-3.5 5h-5z' },
      { d: 'M12 8.5v2' },
      { d: 'M9 10.5h6V19a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2z' },
    ],
    fill: [
      { d: 'M9 10.5h6V19a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2z' },
    ],
  },
  onDuty: {
    parts: [
      { d: 'M17.5 15.5A7.5 7.5 0 1 1 8.5 5a6 6 0 0 0 9 10.5z' },
      { d: 'M16.2 6a2.3 2.3 0 1 0 4.6 0a2.3 2.3 0 1 0 -4.6 0z', dot: true },
    ],
    fill: [
      { d: 'M17.5 15.5A7.5 7.5 0 1 1 8.5 5a6 6 0 0 0 9 10.5z' },
    ],
  },
  shared: {
    parts: [
      { d: 'M3.5 12a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0 -11 0z' },
      { d: 'M9.5 12a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0 -11 0z' },
    ],
    fill: [
      { d: 'M12 7.4a5.5 5.5 0 0 1 0 9.2 5.5 5.5 0 0 1 0-9.2z' },
    ],
  },
  both: {
    parts: [
      { d: 'M3.5 13.5a5 5 0 1 0 10 0a5 5 0 1 0 -10 0z' },
      { d: 'M10.5 13.5a5 5 0 1 0 10 0a5 5 0 1 0 -10 0z' },
      { d: 'M8.5 8.5c0-1.4.9-2.2 2.2-2.1M15.5 8.5c0-1.4.9-2.2 2.2-2.1' },
    ],
  },
} as const satisfies Record<string, DrawnGlyph>;

export type DrawnGlyphName = keyof typeof drawnGlyphs;
