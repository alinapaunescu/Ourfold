// The timers this phone stopped (D9, "Both parents tap Stop"): when the server's earliest-stop rule keeps the
// partner's stop instead, the timer comes back with their name in stopped_by, and the Baby screens say "Sam
// stopped it at 03:21". Ephemeral (Zustand, per device, gone on restart): only a fresh race matters.
import { create } from 'zustand';

interface MyStopsState {
  ids: ReadonlySet<string>;
  add: (ids: readonly string[]) => void;
  remove: (ids: readonly string[]) => void;
}

export const useMyStops = create<MyStopsState>((set) => ({
  ids: new Set(),
  add: (ids) => set((state) => ({ ids: new Set([...state.ids, ...ids]) })),
  remove: (ids) =>
    set((state) => {
      const next = new Set(state.ids);
      for (const id of ids) next.delete(id);
      return { ids: next };
    }),
}));
