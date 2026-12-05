import { retiredMemberColors } from './tokens';

/**
 * The colour to show for a stored member colour. A retired colour (clay) is shown as its replacement (slate),
 * so a row that hasn't synced migration 0017 yet never shows it. Anything else is returned unchanged.
 */
export function displayMemberColor(color: string): string;
export function displayMemberColor(color: string | null): string | null;
export function displayMemberColor(color: string | null): string | null {
  if (color === null) return null;
  return retiredMemberColors[color.toUpperCase()] ?? color;
}
