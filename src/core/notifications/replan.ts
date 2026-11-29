// Lets a module ask for a re-plan (e.g. after the user sets a reminder) without importing the scheduler.
type Listener = () => void;

const listeners = new Set<Listener>();

/** Asks the central scheduler to collect every module's notifications again. */
export function requestReplan(): void {
  for (const listener of [...listeners]) listener();
}

export function onReplanRequested(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
