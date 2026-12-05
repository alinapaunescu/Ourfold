import { render, screen } from '@testing-library/react-native';
import { processColor } from 'react-native';

import { Icon, iconNames, type IconWeight } from '../Icon';
import { drawnGlyphs } from '../icons/drawn';

const weights: IconWeight[] = ['regular', 'bold', 'fill'];

interface HostNode {
  type: string;
  props: Record<string, unknown>;
  children: (HostNode | string)[] | null;
}

// The rendered SVG paths (react-native-svg's host components), with their stroke colour as a processed number.
function renderedPaths(): { stroke: unknown }[] {
  const found: { stroke: unknown }[] = [];
  function walk(node: HostNode | string) {
    if (typeof node === 'string') return;
    if (node.type === 'RNSVGPath') {
      const stroke = node.props.stroke as { payload?: unknown } | null;
      found.push({ stroke: stroke?.payload ?? null });
    }
    node.children?.forEach(walk);
  }
  walk(screen.toJSON() as HostNode);
  return found;
}

describe('Icon', () => {
  it('has no name twice', () => {
    expect(new Set(iconNames).size).toBe(iconNames.length);
  });

  it.each(weights)('renders every icon in the %s weight, none blank', async (weight) => {
    const blank: string[] = [];
    for (const name of iconNames) {
      await render(<Icon name={name} weight={weight} />);
      if (renderedPaths().length === 0) blank.push(name);
    }
    expect(blank).toEqual([]);
  });

  it('cuts the inner details out of a filled drawn glyph in the knockout colour', async () => {
    await render(<Icon name="diaperWet" weight="fill" color="#111111" knockout="#EEEEEE" />);
    const knockout = processColor('#EEEEEE');
    expect(renderedPaths().map((p) => p.stroke)).toContain(knockout);

    await render(<Icon name="diaperWet" weight="regular" color="#111111" knockout="#EEEEEE" />);
    expect(renderedPaths().map((p) => p.stroke)).not.toContain(knockout);
  });

  it('draws the fill shapes only for the fill weight', async () => {
    const outline = drawnGlyphs.sleep.parts.length;
    await render(<Icon name="sleep" weight="regular" />);
    expect(renderedPaths()).toHaveLength(outline);
    await render(<Icon name="sleep" weight="fill" />);
    expect(renderedPaths()).toHaveLength(outline + drawnGlyphs.sleep.fill.length);
  });
});
