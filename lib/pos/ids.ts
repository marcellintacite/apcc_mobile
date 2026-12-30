function randomPart(): string {
  return Math.random().toString(36).slice(2, 10);
}

/** Idempotency-style request key generated once per submission attempt. */
export function createRequestKey(): string {
  return `${Date.now().toString(36)}-${randomPart()}-${randomPart()}`;
}
