type EventListeners<Events> = {
  readonly [Name in keyof Events]: (payload: Events[Name]) => Promise<void>;
};

export interface EventPublisher<Events> {
  emit<Name extends keyof Events>(name: Name, payload: Events[Name]): Promise<void>;
}

function create<Events>(listeners: EventListeners<Events>): EventPublisher<Events> {
  // Capture one required listener per event at startup. There is no runtime subscription API.
  const handlers = { ...listeners };

  async function emit<Name extends keyof Events>(name: Name, payload: Events[Name]) {
    await handlers[name](payload);
  }

  return { emit };
}

const AsyncEventBus = { create };

export default AsyncEventBus;
