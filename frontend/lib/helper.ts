export const isBlank = (v: any) => v === '' || v === null || (Array.isArray(v) && v.length === 0);

export const sanitize = (obj: Record<string, any>) =>
  Object.fromEntries(Object.entries(obj).filter(([, v]) => !isBlank(v)));

export const formatDate = (d?: string) => {
  if (!d || d.trim() === '') return undefined;
  // If user types 'YYYY-MM-DD', convert to midnight UTC
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return new Date(d + 'T00:00:00.000Z').toISOString();
  // If already ISO-ish, let it pass; otherwise you could validate here
  return d;
};
