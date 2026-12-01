// UI state of the Calendar tab that outlives the screen (R: Zustand for ephemeral UI state): the chosen view,
// the filters, and an undo offered by the event editor after a delete (shown once the calendar is back).
import { create } from 'zustand';

import type { ModuleId } from '@/core/modules';

import { NO_FILTERS, type CalendarFilters } from '../logic/display';

export type CalendarView = 'month' | 'week' | 'day' | 'agenda';

export interface UndoOffer {
  id: number;
  message: string;
  undo: () => Promise<void> | void;
}

interface CalendarState {
  view: CalendarView;
  filters: CalendarFilters;
  undo: UndoOffer | null;
  setView: (view: CalendarView) => void;
  toggleMember: (userId: string) => void;
  toggleModule: (moduleId: ModuleId) => void;
  offerUndo: (message: string, undo: () => Promise<void> | void) => void;
  clearUndo: () => void;
}

const toggle = <T,>(list: readonly T[], value: T): T[] =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

let undoCounter = 0;

export const useCalendarStore = create<CalendarState>()((set) => ({
  view: 'month',
  filters: NO_FILTERS,
  undo: null,
  setView: (view) => set({ view }),
  toggleMember: (userId) =>
    set((state) => ({ filters: { ...state.filters, members: toggle(state.filters.members, userId) } })),
  toggleModule: (moduleId) =>
    set((state) => ({ filters: { ...state.filters, modules: toggle(state.filters.modules, moduleId) } })),
  offerUndo: (message, undo) => {
    undoCounter += 1;
    set({ undo: { id: undoCounter, message, undo } });
  },
  clearUndo: () => set({ undo: null }),
}));
