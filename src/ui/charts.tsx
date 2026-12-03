// Simple charts (victory-native on Skia): bars for "per day" totals and a line for growth. Deliberately plain
// (Huckleberry lesson: no dense charts at 3 a.m.). Skia draws them, so screen readers get the numbers from the
// wrapping view's label; callers pass a sentence that lists them.
import { matchFont } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Bar, CartesianChart, Line, Scatter } from 'victory-native';

import { radii, spacing, useTheme } from './theme';

const CHART_HEIGHT = 180;
const LABEL_SIZE = 11;
const BAR_RADIUS = 4;
const POINT_RADIUS = 4;
/** The lowest top of a bar chart's axis, so near-zero data still gets a 0-based axis. */
const MIN_BAR_TOP = 1;

function useChartFont() {
  return useMemo(
    () =>
      matchFont({
        fontFamily: Platform.select({ ios: 'Helvetica', default: 'sans-serif' }),
        fontSize: LABEL_SIZE,
      }),
    [],
  );
}

export interface ChartDatum {
  /** Short label under the bar / point (e.g. "18"). */
  label: string;
  value: number;
}

interface ChartProps {
  data: readonly ChartDatum[];
  /** Read by screen readers instead of the drawing: list the values. */
  accessibilityLabel: string;
  formatValue?: (value: number) => string;
  /** Show every n-th x label (crowded charts). */
  labelEvery?: number;
  testID?: string;
}

type Row = { x: number; y: number };

function useRows(data: readonly ChartDatum[]): Row[] {
  return useMemo(() => data.map((datum, index) => ({ x: index, y: datum.value })), [data]);
}

function xLabel(data: readonly ChartDatum[], every: number) {
  return (x: number) => (Number.isInteger(x) && x % every === 0 ? (data[x]?.label ?? '') : '');
}

export function BarChart({
  data,
  accessibilityLabel,
  formatValue,
  labelEvery = 1,
  testID,
}: ChartProps) {
  const { colors } = useTheme();
  const font = useChartFont();
  const rows = useRows(data);
  // Bars start at 0. With only a floor, near-zero data (2 min of sleep = 0.03 h) gets an axis from -0.5.
  const top = Math.max(MIN_BAR_TOP, ...data.map((datum) => datum.value));
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[styles.frame, { backgroundColor: colors.surfaceMuted }]}
      testID={testID}
    >
      <CartesianChart
        data={rows}
        xKey="x"
        yKeys={['y']}
        domain={{ y: [0, top] }}
        domainPadding={{ left: spacing.lg, right: spacing.lg, top: spacing.lg }}
        xAxis={{
          font,
          labelColor: colors.textMuted,
          lineColor: colors.border,
          tickCount: data.length,
          formatXLabel: xLabel(data, labelEvery),
        }}
        yAxis={[
          {
            font,
            labelColor: colors.textMuted,
            lineColor: colors.border,
            tickCount: 4,
            formatYLabel: (value: number) => (formatValue ? formatValue(value) : String(value)),
          },
        ]}
      >
        {({ points, chartBounds }) => (
          <Bar
            points={points.y}
            chartBounds={chartBounds}
            color={colors.primary}
            innerPadding={0.35}
            roundedCorners={{ topLeft: BAR_RADIUS, topRight: BAR_RADIUS }}
          />
        )}
      </CartesianChart>
    </View>
  );
}

export function LineChart({
  data,
  accessibilityLabel,
  formatValue,
  labelEvery = 1,
  testID,
}: ChartProps) {
  const { colors } = useTheme();
  const font = useChartFont();
  const rows = useRows(data);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[styles.frame, { backgroundColor: colors.surfaceMuted }]}
      testID={testID}
    >
      <CartesianChart
        data={rows}
        xKey="x"
        yKeys={['y']}
        domainPadding={{ left: spacing.lg, right: spacing.lg, top: spacing.lg, bottom: spacing.lg }}
        xAxis={{
          font,
          labelColor: colors.textMuted,
          lineColor: colors.border,
          tickCount: data.length,
          formatXLabel: xLabel(data, labelEvery),
        }}
        yAxis={[
          {
            font,
            labelColor: colors.textMuted,
            lineColor: colors.border,
            tickCount: 4,
            formatYLabel: (value: number) => (formatValue ? formatValue(value) : String(value)),
          },
        ]}
      >
        {({ points }) => (
          <>
            <Line points={points.y} color={colors.primary} strokeWidth={2} />
            <Scatter points={points.y} color={colors.primary} radius={POINT_RADIUS} />
          </>
        )}
      </CartesianChart>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { height: CHART_HEIGHT, borderRadius: radii.md, padding: spacing.sm, overflow: 'hidden' },
});
