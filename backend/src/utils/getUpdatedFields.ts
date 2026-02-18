/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable security/detect-object-injection */

function deepEqual(a: any, b: any): boolean {
  if (a === b) return true;

  if (a == null || b == null) return a === b;

  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
  }

  const isDec = (v: any) => v && typeof v === 'object' && v.constructor?.name === 'Decimal';
  if (isDec(a) || isDec(b)) {
    return isDec(a) && isDec(b) && String(a) === String(b);
  }

  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b)) return false;
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!deepEqual(a[i], b[i])) return false;
    }
    return true;
  }

  if (typeof a === 'object' && typeof b === 'object') {
    const aKeys = Object.keys(a);
    const bKeys = Object.keys(b);
    if (aKeys.length !== bKeys.length) return false;
    for (const k of aKeys) {
      if (!deepEqual(a[k], b[k])) return false;
    }
    return true;
  }

  return a === b;
}
export function getUpdatedFields<T extends Record<string, unknown>>(
  original: T,
  updated: Partial<T>
): Partial<T> {
  const result: Partial<T> = {};
  for (const key of Object.keys(updated) as (keyof T)[]) {
    if (!deepEqual(original[key], updated[key])) {
      result[key] = updated[key];
    }
  }
  return result;
}
