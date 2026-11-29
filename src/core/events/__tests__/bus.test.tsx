import { act, render } from '@testing-library/react-native';

import { createEventBus, events, useEvent, type AppEvent } from '..';

describe('event bus', () => {
  it('delivers events to handlers of that type only, in subscription order', () => {
    const bus = createEventBus();
    const seen: string[] = [];
    bus.on('module.enabled', (e) => seen.push(`a:${e.moduleId}`));
    bus.on('module.enabled', (e) => seen.push(`b:${e.moduleId}`));
    bus.on('module.disabled', (e) => seen.push(`off:${e.moduleId}`));
    bus.emit({ type: 'module.enabled', moduleId: 'pregnancy' });
    expect(seen).toEqual(['a:pregnancy', 'b:pregnancy']);
  });

  it('unsubscribes', () => {
    const bus = createEventBus();
    const handler = jest.fn();
    const off = bus.on('pregnancy.ended', handler);
    expect(bus.listenerCount('pregnancy.ended')).toBe(1);
    off();
    bus.emit({ type: 'pregnancy.ended', pregnancyId: 'p1' });
    expect(handler).not.toHaveBeenCalled();
    expect(bus.listenerCount('pregnancy.ended')).toBe(0);
  });

  it('a failing handler does not stop the others, and only the event type is logged', () => {
    const bus = createEventBus();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const after = jest.fn();
    bus.on('infant.careEventLogged', () => {
      throw new Error('secret detail');
    });
    bus.on('infant.careEventLogged', after);
    const event: AppEvent = {
      type: 'infant.careEventLogged',
      careEventId: 'e1',
      childId: 'c1',
      careType: 'sleep',
    };
    bus.emit(event);
    expect(after).toHaveBeenCalledWith(event);
    expect(warn).toHaveBeenCalledWith('event handler failed', 'infant.careEventLogged');
    warn.mockRestore();
  });

  it('emitting with no listeners is a no-op', () => {
    expect(() =>
      createEventBus().emit({ type: 'pregnancy.ended', pregnancyId: 'x' }),
    ).not.toThrow();
  });

  it('a handler that unsubscribes while handling does not skip the next one', () => {
    const bus = createEventBus();
    const second = jest.fn();
    const off = bus.on('module.disabled', () => off());
    bus.on('module.disabled', second);
    bus.emit({ type: 'module.disabled', moduleId: 'pregnancy' });
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('useEvent subscribes for the component lifetime', async () => {
    const handler = jest.fn();
    function Listener() {
      useEvent('module.enabled', handler);
      return null;
    }
    const view = await render(<Listener />);
    await act(async () => {
      events.emit({ type: 'module.enabled', moduleId: 'pregnancy' });
    });
    expect(handler).toHaveBeenCalledTimes(1);
    await act(async () => {
      await view.unmount();
    });
    events.emit({ type: 'module.enabled', moduleId: 'pregnancy' });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(events.listenerCount('module.enabled')).toBe(0);
  });
});
