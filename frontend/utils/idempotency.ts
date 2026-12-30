/**
 * Generate a collision-resistant Idempotency-Key for mutating API requests (especially billing).
 */
export function createIdempotencyKey(prefix = 'bill'): string {
  const randomPart =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}-${randomPart}`;
}
