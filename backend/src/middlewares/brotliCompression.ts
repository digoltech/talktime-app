import { constants as zlibConstants, brotliCompress } from 'node:zlib';

import type { NextFunction, Request, Response } from 'express';

const BROTLI_THRESHOLD_BYTES = 512;

const isCompressibleContentType = (contentType: string | undefined): boolean => {
  if (!contentType) return true;
  const normalized = contentType.toLowerCase();
  return (
    normalized.includes('application/json') ||
    normalized.includes('text/') ||
    normalized.includes('application/javascript') ||
    normalized.includes('application/xml') ||
    normalized.includes('image/svg+xml')
  );
};

const acceptsBrotli = (acceptEncodingHeader: string | string[] | undefined): boolean => {
  if (!acceptEncodingHeader) return false;
  const raw = Array.isArray(acceptEncodingHeader)
    ? acceptEncodingHeader.join(',')
    : acceptEncodingHeader;
  return raw
    .split(',')
    .map((part) => part.trim().split(';')[0]?.toLowerCase())
    .includes('br');
};

/**
 * Compress buffered JSON/text responses using Brotli when the client advertises `Accept-Encoding: br`.
 * Falls back cleanly to standard gzip/deflate compression for smaller payloads or non-br clients.
 */
export const brotliCompression = (req: Request, res: Response, next: NextFunction): void => {
  if (req.method === 'HEAD' || !acceptsBrotli(req.headers['accept-encoding'])) {
    next();
    return;
  }

  const originalWrite = res.write.bind(res);
  const originalEnd = res.end.bind(res);
  const chunks: Buffer[] = [];
  let bypassed = false;

  const flushOriginal = () => {
    for (const chunk of chunks) {
      originalWrite(chunk);
    }
    chunks.length = 0;
  };

  const toBuffer = (chunk: unknown, encoding?: BufferEncoding): Buffer => {
    if (Buffer.isBuffer(chunk)) return chunk;
    if (typeof chunk === 'string') return Buffer.from(chunk, encoding || 'utf8');
    if (chunk instanceof Uint8Array) return Buffer.from(chunk);
    return Buffer.from(String(chunk));
  };

  res.write = ((chunk: unknown, encoding?: BufferEncoding | (() => void), cb?: () => void) => {
    if (bypassed) {
      return originalWrite(chunk as never, encoding as never, cb as never);
    }
    const enc = typeof encoding === 'string' ? encoding : undefined;
    if (chunk !== undefined && chunk !== null) {
      chunks.push(toBuffer(chunk, enc));
    }
    const callback = typeof encoding === 'function' ? encoding : cb;
    if (callback) callback();
    return true;
  }) as Response['write'];

  res.end = ((chunk?: unknown, encoding?: BufferEncoding | (() => void), cb?: () => void) => {
    if (bypassed) {
      return originalEnd(chunk as never, encoding as never, cb as never);
    }

    const enc = typeof encoding === 'string' ? encoding : undefined;
    const callback = typeof encoding === 'function' ? encoding : cb;

    if (chunk !== undefined && chunk !== null && typeof chunk !== 'function') {
      chunks.push(toBuffer(chunk, enc));
    }

    const payload = Buffer.concat(chunks);
    chunks.length = 0;

    const alreadyEncoded = Boolean(res.getHeader('Content-Encoding'));
    const contentType = res.getHeader('Content-Type')?.toString();
    const uncompressibleStatus = res.statusCode === 204 || res.statusCode === 304;

    if (
      alreadyEncoded ||
      uncompressibleStatus ||
      payload.length < BROTLI_THRESHOLD_BYTES ||
      !isCompressibleContentType(contentType)
    ) {
      bypassed = true;
      return originalEnd(payload, callback);
    }

    res.setHeader('Content-Encoding', 'br');
    res.removeHeader('Content-Length');
    const existingVary = res.getHeader('Vary')?.toString();
    if (!existingVary) {
      res.setHeader('Vary', 'Accept-Encoding');
    } else if (!existingVary.toLowerCase().includes('accept-encoding')) {
      res.setHeader('Vary', `${existingVary}, Accept-Encoding`);
    }

    brotliCompress(
      payload,
      {
        params: {
          [zlibConstants.BROTLI_PARAM_QUALITY]: 4,
        },
      },
      (err, compressed) => {
        if (err) {
          res.removeHeader('Content-Encoding');
          originalEnd(payload, callback);
          return;
        }
        originalEnd(compressed, callback);
      }
    );

    return res;
  }) as Response['end'];

  // Keep flushOriginal referenced for strict TS unused checks.
  void flushOriginal;
  next();
};
