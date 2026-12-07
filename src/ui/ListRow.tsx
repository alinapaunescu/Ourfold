// One row in a GroupedList (D3, `.it`): a lead icon in a small tinted square, a title, an optional muted
// subline, then a chevron or a trailing control. `link` rows are olive words, `danger` rows red words, both
// without an icon. The row grows with the text size; nothing has a fixed height.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type AccessibilityActionEvent, type AccessibilityActionInfo } from 'react-native';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { radii, sizes, spacing, useTheme, type ColorToken } from './theme';

export type ListRowVariant = 'default' | 'link' | 'danger';

export interface ListRowProps {
  title: string;
  subtitle?: string;
  /** A small olive mark after the title, such as "In your tab bar". Words, never a count. */
  tag?: string;
  icon?: IconName;
  /** The lead square's colours: soft olive (default) or soft terracotta for something running or overdue. */
  tint?: 'primary' | 'accent';
  /** A control on the right, such as a Switch. Rows with one aren't pressable themselves. */
  trailing?: ReactNode;
  /** Shown on pressable rows without a trailing control unless false. */
  chevron?: boolean;
  variant?: ListRowVariant;
  onPress?: () => void;
  /** Defaults to the title and subline. */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** Extra screen-reader actions, such as the row's swipe actions (G8, `swipeAccessibility`). */
  accessibilityActions?: AccessibilityActionInfo[];
  onAccessibilityAction?: (event: AccessibilityActionEvent) => void;
  testID?: string;
}

const titleColor: Record<ListRowVariant, ColorToken> = {
  default: 'text',
  link: 'primary',
  danger: 'danger',
};

export function ListRow({
  title,
  subtitle,
  tag,
  icon,
  tint = 'primary',
  trailing,
  chevron,
  variant = 'default',
  onPress,
  accessibilityLabel,
  accessibilityHint,
  accessibilityActions,
  onAccessibilityAction,
  testID,
}: ListRowProps) {
  const { colors } = useTheme();
  const plain = variant !== 'default';
  const leadBackground = tint === 'accent' ? colors.accentSoft : colors.primarySoft;
  const showChevron = !plain && trailing === undefined && onPress !== undefined && chevron !== false;

  const content = (
    <>
      {icon && !plain ? (
        <View style={[styles.lead, { backgroundColor: leadBackground }]}>
          <Icon
            name={icon}
            size={sizes.rowLeadIcon}
            colorToken={tint === 'accent' ? 'accent' : 'primary'}
            knockout={leadBackground}
          />
        </View>
      ) : null}
      <View style={styles.text}>
        <View style={styles.titleLine}>
          <Text variant={plain ? 'label' : 'body'} color={titleColor[variant]}>
            {title}
          </Text>
          {tag ? (
            <View style={[styles.tag, { backgroundColor: colors.primarySoft }]}>
              <Text variant="caption" color="primary">
                {tag}
              </Text>
            </View>
          ) : null}
        </View>
        {subtitle ? (
          <Text variant="caption" color="textMuted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
      {showChevron ? <Icon name="chev" size={sizes.rowLeadIcon} colorToken="textMuted" /> : null}
    </>
  );

  if (onPress === undefined || trailing !== undefined) {
    return (
      <View style={styles.row} {...(testID ? { testID } : {})}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole={variant === 'link' ? 'link' : 'button'}
      accessibilityLabel={accessibilityLabel ?? [title, subtitle, tag].filter(Boolean).join(', ')}
      {...(accessibilityHint ? { accessibilityHint } : {})}
      {...(accessibilityActions ? { accessibilityActions } : {})}
      {...(onAccessibilityAction ? { onAccessibilityAction } : {})}
      onPress={onPress}
      {...(testID ? { testID } : {})}
      style={({ pressed }) => [styles.row, pressed ? { backgroundColor: colors.surfaceMuted } : null]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: sizes.row,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  lead: {
    width: sizes.rowLead,
    height: sizes.rowLead,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: spacing.xxs },
  titleLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  tag: { borderRadius: radii.pill, paddingHorizontal: spacing.xs, paddingVertical: spacing.xxs },
});
