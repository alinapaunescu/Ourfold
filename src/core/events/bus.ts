// A small typed pub/sub. Synchronous delivery in subscription order; one failing handler never stops the others.
import type { AppEvent, AppEventType, EventOf } from './types';

export type Handler<T extends AppEventType> = (event: EventOf<T>) => void;
export type Unsubscribe = () => void;

export interface EventBus {
  emit(event: AppEvent): void;
  on<T extends AppEventType>(type: T, handler: Handler<T>): Unsubscribe;
  /** Number of handlers for a type (tests and leak checks). */
  listenerCount(type: AppEventType): number;
}

type AnyHandler = (event: AppEvent) => void;

export function createEventBus(): EventBus {
  const handlers = new Map<AppEventType, Set<AnyHandler>>();
  return {
    emit(event) {
      const set = handlers.get(event.type);
      if (!set) return;
      for (const handler of [...set]) {
        try {
          handler(event);
        } catch {
          // Log the event type only: payloads may relate to health data (R31).
          console.warn('event handler failed', event.type);
        }
      }
    },
    on(type, handler) {
      // Safe: emit only calls a handler with events of the type it subscribed to.
      const wrapped: AnyHandler = (event) => {
        if (event.type === type) handler(event as EventOf<typeof type>);
      };
      let set = handlers.get(type);
      if (!set) {
        set = new Set();
        handlers.set(type, set);
      }
      set.add(wrapped);
      return () => {
        set.delete(wrapped);
      };
    },
    listenerCount(type) {
      return handlers.get(type)?.size ?? 0;
    },
  };
}

/** The app-wide bus. */
export const events: EventBus = createEventBus();
