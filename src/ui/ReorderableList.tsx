// A short list whose rows can be dragged into a new order by their handle. The drag follows the finger on the JS
// thread (fine for the household lists' few dozen rows); on release `onMove(from, to)` reports the new index and
// the caller writes the new sort key. Screen readers get "Move up" / "Move down" actions on the handle instead.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type AccessibilityActionEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

import { Text } from './Text';
import { minTouchTarget, useTheme } from './theme';

/**
 * Where a row dragged by `dy` points from index `from` lands, given every row's height: it passes a neighbour
 * once it has moved more than half of that neighbour's height.
 */
export function dropIndex(heights: readonly number[], from: number, dy: number): number {
  let to = from;
  let remaining = dy;
  if (dy > 0) {
    while (to < heights.length - 1 && remaining > (heights[to + 1] ?? 0) / 2) {
      remaining -= heights[to + 1] ?? 0;
      to += 1;
    }
  } else {
    while (to > 0 && -remaining > (heights[to - 1] ?? 0) / 2) {
      remaining += heights[to - 1] ?? 0;
      to -= 1;
    }
  }
  return to;
}

/** How far row `index` moves aside while row `from` is dragged over to `to`. */
export function shiftFor(index: number, from: number, to: number, draggedHeight: number): number {
  if (from < to && index > from && index <= to) return -draggedHeight;
  if (to < from && index >= to && index < from) return draggedHeight;
  return 0;
}

export interface ReorderLabels {
  /** Announced on the handle, e.g. "Reorder Milk". */
  handle: string;
  moveUp: string;
  moveDown: string;
}

export interface ReorderableListProps<T extends { id: string }> {
  items: readonly T[];
  renderItem: (item: T, index: number) => ReactNode;
  labels: (item: T) => ReorderLabels;
  onMove: (from: number, to: number) => void;
  testID?: string;
}

interface Drag {
  index: number;
  dy: number;
}

function Handle({
  index,
  count,
  labels,
  onDrag,
  onDrop,
  onMove,
  testID,
}: {
  index: number;
  count: number;
  labels: ReorderLabels;
  onDrag: (index: number, dy: number) => void;
  onDrop: (index: number, dy: number) => void;
  onMove: (from: number, to: number) => void;
  testID: string;
}) {
  // The gesture keeps the callbacks it was created with; read the latest props through a ref.
  const latest = useRef({ index, onDrag, onDrop });
  useEffect(() => {
    latest.current = { index, onDrag, onDrop };
  });
  const pan = usePanGesture({
    runOnJS: true,
    minDistance: 0,
    onUpdate: (event) => latest.current.onDrag(latest.current.index, event.translationY),
    onDeactivate: (event) => latest.current.onDrop(latest.current.index, event.translationY),
  });

  const actions = [
    ...(index > 0 ? [{ name: 'moveUp', label: labels.moveUp }] : []),
    ...(index < count - 1 ? [{ name: 'moveDown', label: labels.moveDown }] : []),
  ];
  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'moveUp') onMove(index, index - 1);
    if (event.nativeEvent.actionName === 'moveDown') onMove(index, index + 1);
  };

  return (
    <GestureDetector gesture={pan}>
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel={labels.handle}
        accessibilityActions={actions}
        onAccessibilityAction={onAccessibilityAction}
        style={styles.handle}
        testID={testID}
      >
        <Text color="textMuted" accessible={false}>
          ≡
        </Text>
      </View>
    </GestureDetector>
  );
}

export function ReorderableList<T extends { id: string }>({
  items,
  renderItem,
  labels,
  onMove,
  testID = 'reorderable',
}: ReorderableListProps<T>) {
  const { colors } = useTheme();
  const [heights, setHeights] = useState<Record<string, number>>({});
  const [drag, setDrag] = useState<Drag | null>(null);
  const list = items.map((item) => heights[item.id] ?? minTouchTarget);
  const target = drag ? dropIndex(list, drag.index, drag.dy) : null;

  const onDrop = (index: number, dy: number) => {
    setDrag(null);
    const to = dropIndex(list, index, dy);
    if (to !== index) onMove(index, to);
  };

  return (
    <View testID={testID}>
      {items.map((item, index) => {
        const dragging = drag?.index === index;
        const offset = dragging
          ? drag.dy
          : drag && target !== null
            ? shiftFor(index, drag.index, target, list[drag.index] ?? 0)
            : 0;
        return (
          <View
            key={item.id}
            onLayout={(event) => {
              const height = event.nativeEvent.layout.height;
              setHeights((current) => (current[item.id] === height ? current : { ...current, [item.id]: height }));
            }}
            style={[
              styles.row,
              { transform: [{ translateY: offset }] },
              dragging ? [styles.dragging, { backgroundColor: colors.surfaceMuted }] : null,
            ]}
          >
            <View style={styles.content}>{renderItem(item, index)}</View>
            <Handle
              index={index}
              count={items.length}
              labels={labels(item)}
              onDrag={(i, dy) => setDrag({ index: i, dy })}
              onDrop={onDrop}
              onMove={onMove}
              testID={`${testID}-handle-${item.id}`}
            />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  content: { flex: 1 },
  dragging: { zIndex: 1, opacity: 0.9 },
  handle: {
    width: minTouchTarget,
    minHeight: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
