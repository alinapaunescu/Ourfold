// The babies the module tracks: children with a birth date (the manifest's requirement), in family order.
import { useMemo } from 'react';

import { useModuleContext, type ChildSummary } from '@/core/modules';

import { useChildStore } from './childStore';

export interface InfantChildren {
  children: readonly ChildSummary[];
  /** The baby the screens show; null only when there is none. */
  selected: ChildSummary | null;
  /** Who a quick log is for: every baby with "log for both" on, else the selected one. */
  targets: readonly ChildSummary[];
  logForAll: boolean;
  nameOf: (childId: string) => string;
}

export function eligibleChildren(children: readonly ChildSummary[]): ChildSummary[] {
  return children.filter((child) => child.birthDate !== null);
}

export function useInfantChildren(): InfantChildren {
  const ctx = useModuleContext();
  const selectedId = useChildStore((state) => state.selectedChildId);
  const logForAll = useChildStore((state) => state.logForAll);
  return useMemo(() => {
    const children = eligibleChildren(ctx.children);
    const selected = children.find((child) => child.id === selectedId) ?? children[0] ?? null;
    const forAll = logForAll && children.length > 1;
    const names = new Map(ctx.children.map((child) => [child.id, child.name]));
    return {
      children,
      selected,
      targets: forAll ? children : selected ? [selected] : [],
      logForAll: forAll,
      nameOf: (childId: string) => names.get(childId) ?? '',
    };
  }, [ctx.children, selectedId, logForAll]);
}
