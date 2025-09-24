interface RateLimitResult {
  success: boolean;
  reset: number;
  remaining: number;
}

interface RateLimitOptions {
  interval: number; // Time window in milliseconds
  uniqueTokenPerInterval: number; // Max unique tokens per interval
}

class RateLimiter {
  private requests: Map<string, { count: number; resetTime: number }>;
  private options: RateLimitOptions;

  constructor(options: RateLimitOptions) {
    this.requests = new Map();
    this.options = options;
  }

  async check(limit: number, token: string): Promise<RateLimitResult> {
    const now = Date.now();
    const windowStart = now - this.options.interval;

    // Clean up expired entries
    this.cleanup(windowStart);

    const existing = this.requests.get(token);
    const resetTime = now + this.options.interval;

    if (!existing) {
      // First request for this token
      this.requests.set(token, {
        count: 1,
        resetTime
      });

      return {
        success: true,
        reset: resetTime,
        remaining: limit - 1
      };
    }

    if (existing.resetTime <= now) {
      // Window has expired, reset
      this.requests.set(token, {
        count: 1,
        resetTime
      });

      return {
        success: true,
        reset: resetTime,
        remaining: limit - 1
      };
    }

    // Within current window
    if (existing.count >= limit) {
      return {
        success: false,
        reset: existing.resetTime,
        remaining: 0
      };
    }

    // Increment count
    existing.count++;
    this.requests.set(token, existing);

    return {
      success: true,
      reset: existing.resetTime,
      remaining: limit - existing.count
    };
  }

  private cleanup(windowStart: number) {
    // Remove entries older than the current window
    for (const [token, data] of this.requests.entries()) {
      if (data.resetTime <= windowStart) {
        this.requests.delete(token);
      }
    }

    // Limit memory usage by keeping only recent entries
    if (this.requests.size > this.options.uniqueTokenPerInterval) {
      const entries = Array.from(this.requests.entries());
      entries.sort((a, b) => b[1].resetTime - a[1].resetTime);

      // Keep only the most recent entries
      const toKeep = entries.slice(0, this.options.uniqueTokenPerInterval);
      this.requests.clear();

      for (const [token, data] of toKeep) {
        this.requests.set(token, data);
      }
    }
  }

  // Get current stats for a token
  getStats(token: string): { count: number; resetTime: number } | null {
    return this.requests.get(token) || null;
  }

  // Clear all rate limit data (useful for testing)
  clear(): void {
    this.requests.clear();
  }

  // Get current size of the rate limit cache
  size(): number {
    return this.requests.size;
  }
}

// Global rate limiter instances
const rateLimiters = new Map<string, RateLimiter>();

export function rateLimit(options: RateLimitOptions): RateLimiter {
  // Create a unique key for this rate limiter configuration
  const key = `${options.interval}-${options.uniqueTokenPerInterval}`;

  if (!rateLimiters.has(key)) {
    rateLimiters.set(key, new RateLimiter(options));
  }

  return rateLimiters.get(key)!;
}

// Utility function for common rate limiting patterns
export const createRateLimit = {
  // Standard API rate limit (100 requests per minute)
  api: () => rateLimit({
    interval: 60 * 1000, // 1 minute
    uniqueTokenPerInterval: 1000
  }),

  // Strict rate limit for sensitive endpoints (10 requests per minute)
  strict: () => rateLimit({
    interval: 60 * 1000, // 1 minute
    uniqueTokenPerInterval: 500
  }),

  // Payment rate limit (5 requests per minute)
  payment: () => rateLimit({
    interval: 60 * 1000, // 1 minute
    uniqueTokenPerInterval: 200
  }),

  // Authentication rate limit (3 requests per minute)
  auth: () => rateLimit({
    interval: 60 * 1000, // 1 minute
    uniqueTokenPerInterval: 100
  }),

  // Booking rate limit (20 requests per 5 minutes)
  booking: () => rateLimit({
    interval: 5 * 60 * 1000, // 5 minutes
    uniqueTokenPerInterval: 500
  })
};

// Middleware helper for Next.js API routes
export function withRateLimit(
  limiter: RateLimiter,
  limit: number,
  getIdentifier: (request: Request) => string = (req) => {
    // Default identifier: IP address from headers
    const forwarded = req.headers.get('x-forwarded-for');
    const realIp = req.headers.get('x-real-ip');
    return forwarded?.split(',')[0] || realIp || 'anonymous';
  }
) {
  return async function rateLimitMiddleware(request: Request): Promise<Response | null> {
    const identifier = getIdentifier(request);
    const result = await limiter.check(limit, identifier);

    if (!result.success) {
      const resetDate = new Date(result.reset);

      return new Response(
        JSON.stringify({
          error: 'Rate limit exceeded',
          limit,
          remaining: result.remaining,
          reset: resetDate.toISOString(),
          retryAfter: Math.ceil((result.reset - Date.now()) / 1000)
        }),
        {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'X-RateLimit-Limit': limit.toString(),
            'X-RateLimit-Remaining': result.remaining.toString(),
            'X-RateLimit-Reset': resetDate.toISOString(),
            'Retry-After': Math.ceil((result.reset - Date.now()) / 1000).toString()
          }
        }
      );
    }

    return null; // No rate limit hit, continue with request
  };
}