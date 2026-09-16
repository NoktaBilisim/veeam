import { describe, it, expect, beforeEach } from 'vitest';
import { MemoryCache } from '@/lib/cache/memory-cache';

describe('In-Memory Cache (MemoryCache)', () => {
  let cache: MemoryCache;

  beforeEach(() => {
    cache = new MemoryCache(2); // 2 seconds default TTL
  });

  it('AC-12: should store and retrieve values within TTL', () => {
    cache.set('key1', { name: 'Veeam Job 1' });
    const val = cache.get<{ name: string }>('key1');
    expect(val).not.toBeNull();
    expect(val?.name).toBe('Veeam Job 1');
  });

  it('AC-12: should return null for non-existing keys', () => {
    const val = cache.get('non_existent');
    expect(val).toBeNull();
  });

  it('AC-12: should expire data after custom TTL in seconds', async () => {
    cache.set('short_key', 'quick_val', 1); // 1 second TTL
    expect(cache.get('short_key')).toBe('quick_val');

    await new Promise((res) => setTimeout(res, 1100));
    expect(cache.get('short_key')).toBeNull();
  });

  it('AC-12: should delete individual keys properly', () => {
    cache.set('key_to_delete', 'value');
    expect(cache.get('key_to_delete')).toBe('value');
    cache.delete('key_to_delete');
    expect(cache.get('key_to_delete')).toBeNull();
  });

  it('AC-12: should clear all keys and reset stats', () => {
    cache.set('k1', 1);
    cache.set('k2', 2);
    cache.clear();
    expect(cache.get('k1')).toBeNull();
    expect(cache.get('k2')).toBeNull();
    const stats = cache.getStats();
    expect(stats.keysCount).toBe(0);
  });

  it('AC-12: should track hit and miss statistics accurately', () => {
    cache.set('stat_key', 'val');
    cache.get('stat_key'); // Hit 1
    cache.get('stat_key'); // Hit 2
    cache.get('missing');  // Miss 1

    const stats = cache.getStats();
    expect(stats.hitCount).toBe(2);
    expect(stats.missCount).toBe(1);
    expect(stats.hitRatio).toBe(0.67);
  });
});
