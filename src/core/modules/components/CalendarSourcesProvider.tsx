// Merges calendarSources from all enabled modules for a date range (§5; the shared calendar uses it in Phase 6).
// Sources are React hooks, and the set of sources changes when modules are toggled, so each source runs in its
// own invisible child component (hooks can't be called in a changing loop) and reports its items up.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { useEnabledManifests } from '../context';
import { mergeCalendarItems } from '../surfaces';
import type { CalendarItem, CalendarRange, CalendarSource } from '../types';

const CalendarItemsContext = createContext<readonly CalendarItem[]>([]);

/** The merged items of the nearest <CalendarSourcesProvider>. */
export function useCalendarItems(): readonly CalendarItem[] {
  return useContext(CalendarItemsContext);
}

function itemsKey(items: readonly CalendarItem[]): string {
  return JSON.stringify(items);
}

interface CollectorProps {
  sourceKey: string;
  source: CalendarSource;
  range: CalendarRange;
  report: (key: string, items: readonly CalendarItem[]) => void;
}

function SourceCollector({ sourceKey, source, range, report }: CollectorProps) {
  const items = source.useItems(range);
  const key = itemsKey(items);
  useEffect(() => {
    report(sourceKey, items);
    // Report only when the content changed, not on every new array identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceKey, key, report]);
  return null;
}

export interface CalendarSourcesProviderProps {
  range: CalendarRange;
  children: ReactNode;
}

export function CalendarSourcesProvider({ range, children }: CalendarSourcesProviderProps) {
  const enabled = useEnabledManifests();
  const [bySource, setBySource] = useState<Record<string, readonly CalendarItem[]>>({});

  const sources = useMemo(
    () =>
      enabled.flatMap((manifest) =>
        (manifest.calendarSources ?? []).map((source) => ({
          key: `${manifest.id}:${source.id}`,
          source,
        })),
      ),
    [enabled],
  );

  const report = useCallback((key: string, items: readonly CalendarItem[]) => {
    setBySource((current) =>
      itemsKey(current[key] ?? []) === itemsKey(items) ? current : { ...current, [key]: items },
    );
  }, []);

  const merged = useMemo(() => {
    const live = new Set(sources.map((s) => s.key));
    return mergeCalendarItems(
      Object.entries(bySource)
        .filter(([key]) => live.has(key))
        .map(([, items]) => items),
    );
  }, [bySource, sources]);

  return (
    <CalendarItemsContext.Provider value={merged}>
      {sources.map(({ key, source }) => (
        <SourceCollector key={key} sourceKey={key} source={source} range={range} report={report} />
      ))}
      {children}
    </CalendarItemsContext.Provider>
  );
}
