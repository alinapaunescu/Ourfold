import { useEffect, useRef } from 'react';

import { events, type Handler } from './bus';
import type { AppEventType } from './types';

export { createEventBus, events, type EventBus, type Handler, type Unsubscribe } from './bus';
export type { AppEvent, AppEventType, EventOf } from './types';

/** Subscribes for the lifetime of the component. The latest handler is always used. */
export function useEvent<T extends AppEventType>(type: T, handler: Handler<T>): void {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => events.on(type, (event) => latest.current(event)), [type]);
}
