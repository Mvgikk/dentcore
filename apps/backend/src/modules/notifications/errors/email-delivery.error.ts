export class EmailDeliveryError extends Error {
  constructor() {
    super('Email delivery failed.');
  }
}
