interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

export interface CacheStats {
  hitCount: number;
  missCount: number;
  keysCount: number;
  hitRatio: number;
}

export class MemoryCache {
  private cache: Map<string, CacheEntry<unknown>> = new Map();
  private hitCount = 0;
  private missCount = 0;
  private defaultTtlSeconds: number;

  constructor(defaultTtlSeconds = 30) {
    this.defaultTtlSeconds = defaultTtlSeconds;
  }

  get<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) {
      this.missCount++;
      return null;
    }

    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      this.missCount++;
      return null;
    }

    this.hitCount++;
    return entry.data as T;
  }

  set<T>(key: string, data: T, ttlSeconds?: number): void {
    const ttl = ttlSeconds !== undefined ? ttlSeconds : this.defaultTtlSeconds;
    const expiresAt = Date.now() + ttl * 1000;
    this.cache.set(key, { data, expiresAt });
  }

  delete(key: string): void {
    this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
    this.hitCount = 0;
    this.missCount = 0;
  }

  getStats(): CacheStats {
    // Purge expired keys before reporting count
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
      }
    }

    const totalRequests = this.hitCount + this.missCount;
    const hitRatio = totalRequests > 0 ? Number((this.hitCount / totalRequests).toFixed(2)) : 0;

    return {
      hitCount: this.hitCount,
      missCount: this.missCount,
      keysCount: this.cache.size,
      hitRatio,
    };
  }
}

export const memoryCache = new MemoryCache(30);
