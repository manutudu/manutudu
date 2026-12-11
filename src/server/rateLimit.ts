import type { NextFunction, Request, Response } from 'express';

const windowStore = new Map<string, { count: number; resetAt: number }>();

export function apiRateLimiter(maxRequests = 180, windowMs = 60_000) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip || req.headers['x-forwarded-for']?.toString() || 'anon';
    const now = Date.now();
    const entry = windowStore.get(key);

    if (!entry || entry.resetAt <= now) {
      windowStore.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (entry.count >= maxRequests) {
      return res.status(429).json({
        error: 'Too many requests. Please slow down and try again shortly.',
      });
    }

    entry.count += 1;
    return next();
  };
}
