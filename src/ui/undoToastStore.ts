// How far an undo toast reaches up from the bottom of its screen, in points (0 when none shows). A Fab reads it
// to move up while the toast shows (D3, `.hasundo .fab`).
import { create } from 'zustand';

interface UndoToastLift {
  lift: number;
  setLift: (lift: number) => void;
}

export const useUndoToastLift = create<UndoToastLift>()((set) => ({
  lift: 0,
  setLift: (lift) => set({ lift }),
}));
