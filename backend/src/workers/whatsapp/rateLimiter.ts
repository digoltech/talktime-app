/**
 * Token Bucket Rate Limiter for WhatsApp API
 * Respects Meta's rate limits (default: 80 messages/second for templates)
 */

export class WhatsAppRateLimiter {
  private tokens: number;
  private lastRefill: number;
  private readonly maxTokens: number;
  private readonly refillRatePerSecond: number;
  private waitQueue: (() => void)[] = [];

  constructor(ratePerSecond?: number) {
    const configuredRate = Number(process.env.WHATSAPP_RATE_LIMIT_PER_SECOND) || 80;
    this.maxTokens = ratePerSecond ?? configuredRate;
    this.tokens = this.maxTokens;
    this.refillRatePerSecond = this.maxTokens;
    this.lastRefill = Date.now();
  }

  /**
   * Refill tokens based on time elapsed
   */
  private refill(): void {
    const now = Date.now();
    const elapsed = (now - this.lastRefill) / 1000; // Convert to seconds
    const tokensToAdd = elapsed * this.refillRatePerSecond;

    this.tokens = Math.min(this.maxTokens, this.tokens + tokensToAdd);
    this.lastRefill = now;
  }

  /**
   * Try to acquire a token immediately
   * @returns true if token acquired, false if rate limited
   */
  public tryAcquire(): boolean {
    this.refill();

    if (this.tokens >= 1) {
      this.tokens -= 1;
      return true;
    }

    return false;
  }

  /**
   * Acquire a token, waiting if necessary
   * @returns Promise that resolves when token is acquired
   */
  public async acquire(): Promise<void> {
    return new Promise((resolve) => {
      if (this.tryAcquire()) {
        resolve();
        return;
      }

      // Add to wait queue
      this.waitQueue.push(resolve);

      // Process queue on next tick
      this.processQueue();
    });
  }

  /**
   * Process waiting requests
   */
  private processQueue(): void {
    if (this.waitQueue.length === 0) return;

    // Calculate time until next token is available
    const tokensNeeded = 1 - this.tokens;
    const waitMs = Math.ceil((tokensNeeded / this.refillRatePerSecond) * 1000);

    setTimeout(() => {
      this.refill();

      while (this.waitQueue.length > 0 && this.tokens >= 1) {
        const resolve = this.waitQueue.shift();
        if (resolve) {
          this.tokens -= 1;
          resolve();
        }
      }

      // Continue processing if more waiting
      if (this.waitQueue.length > 0) {
        this.processQueue();
      }
    }, Math.max(waitMs, 10)); // Minimum 10ms to avoid tight loops
  }

  /**
   * Get current token count (for monitoring)
   */
  public getAvailableTokens(): number {
    this.refill();
    return Math.floor(this.tokens);
  }

  /**
   * Get queue length (for monitoring)
   */
  public getQueueLength(): number {
    return this.waitQueue.length;
  }

  /**
   * Reset the rate limiter (useful for testing)
   */
  public reset(): void {
    this.tokens = this.maxTokens;
    this.lastRefill = Date.now();
    this.waitQueue = [];
  }
}

// Singleton instance for shared use
let rateLimiterInstance: WhatsAppRateLimiter | null = null;

export function getWhatsAppRateLimiter(): WhatsAppRateLimiter {
  if (!rateLimiterInstance) {
    rateLimiterInstance = new WhatsAppRateLimiter();
  }
  return rateLimiterInstance;
}

/**
 * Per-store rate limiters for multi-store support
 * Each store might have its own rate limits
 */
const storeRateLimiters = new Map<number, WhatsAppRateLimiter>();

export function getStoreRateLimiter(storeId: number): WhatsAppRateLimiter {
  if (!storeRateLimiters.has(storeId)) {
    storeRateLimiters.set(storeId, new WhatsAppRateLimiter());
  }
  return storeRateLimiters.get(storeId)!;
}
