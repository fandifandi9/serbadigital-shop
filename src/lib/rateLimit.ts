type Bucket = {
  count: number
  resetAt: number
}

const memoryBuckets = new Map<string, Bucket>()

function getClientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for")
  if (xff) return xff.split(",")[0]?.trim() || "unknown"
  return req.headers.get("x-real-ip") || "unknown"
}

/**
 * Lightweight in-memory limiter.
 * Note: for multi-instance production, replace with Redis/shared store.
 */
export function checkRateLimit(req: Request, keyPrefix: string, max: number, windowMs: number) {
  const ip = getClientIp(req)
  const now = Date.now()
  const key = `${keyPrefix}:${ip}`
  const current = memoryBuckets.get(key)

  if (!current || now >= current.resetAt) {
    memoryBuckets.set(key, { count: 1, resetAt: now + windowMs })
    return { ok: true, remaining: max - 1 }
  }

  if (current.count >= max) {
    return { ok: false, remaining: 0, retryAfterMs: Math.max(0, current.resetAt - now) }
  }

  current.count += 1
  memoryBuckets.set(key, current)
  return { ok: true, remaining: max - current.count }
}

