type CursorPayload = {
  createdAt: string;
  id: number;
};

export const encodeCursor = (payload: CursorPayload) =>
  Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');

export const decodeCursor = (cursor: string | undefined | null): CursorPayload | null => {
  if (!cursor) return null;
  try {
    const json = Buffer.from(cursor, 'base64url').toString('utf8');
    const parsed = JSON.parse(json) as Partial<CursorPayload>;
    if (!parsed.createdAt || typeof parsed.id !== 'number') return null;
    return { createdAt: parsed.createdAt, id: parsed.id };
  } catch {
    return null;
  }
};

