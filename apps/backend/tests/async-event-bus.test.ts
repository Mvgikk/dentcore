import { setImmediate } from 'node:timers/promises';
import { expect, it } from 'vitest';
import AsyncEventBus from '../src/common/events/async-event-bus.ts';

interface TestEvents {
  Requested: { id: number };
}

it('waits for the listener and isolates registrations per publisher', async () => {
  const calls: number[] = [];
  const first = AsyncEventBus.create<TestEvents>({
    async Requested(event) {
      await setImmediate();
      calls.push(event.id);
    },
  });
  const second = AsyncEventBus.create<TestEvents>({
    async Requested(event) {
      calls.push(-event.id);
    },
  });

  await first.emit('Requested', { id: 1 });
  expect(calls).toEqual([1]);
  await second.emit('Requested', { id: 2 });
  expect(calls).toEqual([1, -2]);
});

it('rejects publication for both synchronous throws and asynchronous failures', async () => {
  const failure = new Error('Listener failed');
  const events = AsyncEventBus.create<TestEvents>({
    Requested({ id }) {
      if (id === 1) throw failure;
      return Promise.reject(failure);
    },
  });

  await expect(events.emit('Requested', { id: 1 })).rejects.toBe(failure);
  await expect(events.emit('Requested', { id: 2 })).rejects.toBe(failure);
});
