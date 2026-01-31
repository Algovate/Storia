import { Redis } from 'ioredis';
import { redisManager } from './redis';
import { logger } from './logger';

// Cache configuration interfaces
export interface CacheConfig {
  defaultTTL?: number; // seconds
  keyPrefix?: string;
  enableMetrics?: boolean;
  compressionThreshold?: number; // bytes
}

export interface CacheOptions {
  ttl?: number; // seconds
  tags?: string[];
  dependencies?: string[];
  compress?: boolean;
}

export interface CacheMetrics {
  hits: number;
  misses: number;
  sets: number;
  deletes: number;
  errors: number;
  totalOperations: number;
}

export interface BatchOperation<T = any> {
  key: string;
  value?: T;
  options?: CacheOptions;
}

export interface CacheEntry<T = any> {
  value: T;
  metadata: {
    createdAt: number;
    expiresAt?: number;
    tags?: string[];
    dependencies?: string[];
    compressed?: boolean;
  };
}

// Cache key patterns for different data types
export const CACHE_KEYS = {
  // User-related caches
  USER_PROFILE: (userId: string) => `user:profile:${userId}`,
  USER_PREFERENCES: (userId: string) => `user:preferences:${userId}`,
  USER_SESSIONS: (userId: string) => `user:sessions:${userId}`,

  // Story-related caches
  STORY_METADATA: (storyId: string) => `story:metadata:${storyId}`,
  STORY_CONTENT: (storyId: string) => `story:content:${storyId}`,
  STORY_PARSED: (storyId: string) => `story:parsed:${storyId}`,
  STORY_VARIABLES: (storyId: string) => `story:variables:${storyId}`,

  // Scene and choice caches
  SCENE_DATA: (storyId: string, sceneId: string) => `scene:${storyId}:${sceneId}`,
  CHOICE_OUTCOMES: (storyId: string, choiceId: string) => `choice:${storyId}:${choiceId}`,

  // Game state caches
  GAME_STATE: (userId: string, storyId: string) => `gamestate:${userId}:${storyId}`,
  SAVE_SLOTS: (userId: string, storyId: string) => `saves:${userId}:${storyId}`,

  // Performance and analytics
  ANALYTICS_DATA: (type: string, period: string) => `analytics:${type}:${period}`,
  PERFORMANCE_METRICS: (endpoint: string) => `perf:${endpoint}`,

  // System caches
  CONFIG: (key: string) => `config:${key}`,
  FEATURE_FLAGS: () => 'features:flags',

  // Tags for cache invalidation
  TAGS: {
    USER: (userId: string) => `tag:user:${userId}`,
    STORY: (storyId: string) => `tag:story:${storyId}`,
    GAME: (userId: string, storyId: string) => `tag:game:${userId}:${storyId}`,
    ANALYTICS: () => 'tag:analytics',
    CONFIG: () => 'tag:config'
  }
} as const;

// TTL constants (in seconds)
export const CACHE_TTL = {
  SHORT: 5 * 60,        // 5 minutes
  MEDIUM: 30 * 60,      // 30 minutes
  LONG: 2 * 60 * 60,    // 2 hours
  VERY_LONG: 24 * 60 * 60, // 24 hours
  PERMANENT: -1         // No expiration
} as const;

class CacheService {
  private static instance: CacheService;
  private client: Redis | null = null;
  private config: CacheConfig;
  private metrics: CacheMetrics;

  private constructor(config: CacheConfig = {}) {
    this.config = {
      defaultTTL: CACHE_TTL.MEDIUM,
      keyPrefix: 'storia:',
      enableMetrics: true,
      compressionThreshold: 1024, // 1KB
      ...config
    };

    this.metrics = {
      hits: 0,
      misses: 0,
      sets: 0,
      deletes: 0,
      errors: 0,
      totalOperations: 0
    };
  }

  static getInstance(config?: CacheConfig): CacheService {
    if (!CacheService.instance) {
      CacheService.instance = new CacheService(config);
    }
    return CacheService.instance;
  }

  async initialize(): Promise<void> {
    try {
      await redisManager.connect();
      this.client = redisManager.getClient();
      logger.info('Cache service initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize cache service:', error);
      throw error;
    }
  }

  private getClient(): Redis {
    if (!this.client) {
      throw new Error('Cache service not initialized. Call initialize() first.');
    }
    return this.client;
  }

  private buildKey(key: string): string {
    return `${this.config.keyPrefix}${key}`;
  }

  private updateMetrics(operation: keyof CacheMetrics): void {
    if (this.config.enableMetrics) {
      this.metrics[operation]++;
      this.metrics.totalOperations++;
    }
  }

  private async serialize<T>(value: T, compress = false): Promise<string> {
    try {
      const serialized = JSON.stringify({
        value,
        metadata: {
          createdAt: Date.now(),
          compressed: compress
        }
      });

      // TODO: Add compression logic here if needed
      return serialized;
    } catch (error) {
      logger.error('Serialization error:', error);
      throw new Error('Failed to serialize cache value');
    }
  }

  private async deserialize<T>(data: string): Promise<CacheEntry<T>> {
    try {
      const parsed = JSON.parse(data);

      // TODO: Add decompression logic here if needed

      return parsed as CacheEntry<T>;
    } catch (error) {
      logger.error('Deserialization error:', error);
      throw new Error('Failed to deserialize cache value');
    }
  }

  // Core cache operations
  async get<T>(key: string): Promise<T | null> {
    try {
      const client = this.getClient();
      const fullKey = this.buildKey(key);

      const data = await client.get(fullKey);

      if (!data) {
        this.updateMetrics('misses');
        return null;
      }

      const entry = await this.deserialize<T>(data);
      this.updateMetrics('hits');

      return entry.value;
    } catch (error) {
      this.updateMetrics('errors');
      logger.error(`Cache get error for key ${key}:`, error);
      return null;
    }
  }

  async set<T>(key: string, value: T, options: CacheOptions = {}): Promise<boolean> {
    try {
      const client = this.getClient();
      const fullKey = this.buildKey(key);

      const ttl = options.ttl ?? this.config.defaultTTL;
      const serialized = await this.serialize(value, options.compress);

      let result: string | null;

      if (ttl && ttl > 0) {
        result = await client.setex(fullKey, ttl, serialized);
      } else {
        result = await client.set(fullKey, serialized);
      }

      // Handle tags for cache invalidation
      if (options.tags && options.tags.length > 0) {
        await this.addTags(key, options.tags);
      }

      // Handle dependencies
      if (options.dependencies && options.dependencies.length > 0) {
        await this.addDependencies(key, options.dependencies);
      }

      this.updateMetrics('sets');
      return result === 'OK';
    } catch (error) {
      this.updateMetrics('errors');
      logger.error(`Cache set error for key ${key}:`, error);
      return false;
    }
  }

  async delete(key: string): Promise<boolean> {
    try {
      const client = this.getClient();
      const fullKey = this.buildKey(key);

      const result = await client.del(fullKey);

      // Clean up tags and dependencies
      await this.removeTags(key);
      await this.removeDependencies(key);

      this.updateMetrics('deletes');
      return result > 0;
    } catch (error) {
      this.updateMetrics('errors');
      logger.error(`Cache delete error for key ${key}:`, error);
      return false;
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const client = this.getClient();
      const fullKey = this.buildKey(key);

      const result = await client.exists(fullKey);
      return result === 1;
    } catch (error) {
      this.updateMetrics('errors');
      logger.error(`Cache exists error for key ${key}:`, error);
      return false;
    }
  }

  async ttl(key: string): Promise<number> {
    try {
      const client = this.getClient();
      const fullKey = this.buildKey(key);

      return await client.ttl(fullKey);
    } catch (error) {
      this.updateMetrics('errors');
      logger.error(`Cache TTL error for key ${key}:`, error);
      return -2; // Key doesn't exist
    }
  }

  // Batch operations
  async mget<T>(keys: string[]): Promise<(T | null)[]> {
    try {
      const client = this.getClient();
      const fullKeys = keys.map(key => this.buildKey(key));

      const results = await client.mget(...fullKeys);

      const deserializedResults = await Promise.all(
        results.map(async (data, index) => {
          if (!data) {
            this.updateMetrics('misses');
            return null;
          }

          try {
            const entry = await this.deserialize<T>(data);
            this.updateMetrics('hits');
            return entry.value;
          } catch (error) {
            logger.error(`Deserialization error for key ${keys[index]}:`, error);
            this.updateMetrics('errors');
            return null;
          }
        })
      );

      return deserializedResults;
    } catch (error) {
      this.updateMetrics('errors');
      logger.error('Cache mget error:', error);
      return keys.map(() => null);
    }
  }

  async mset<T>(operations: BatchOperation<T>[]): Promise<boolean> {
    try {
      const client = this.getClient();
      const pipeline = client.pipeline();

      for (const op of operations) {
        const fullKey = this.buildKey(op.key);
        const serialized = await this.serialize(op.value, op.options?.compress);
        const ttl = op.options?.ttl ?? this.config.defaultTTL;

        if (ttl && ttl > 0) {
          pipeline.setex(fullKey, ttl, serialized);
        } else {
          pipeline.set(fullKey, serialized);
        }

        // Handle tags and dependencies in batch
        if (op.options?.tags) {
          await this.addTags(op.key, op.options.tags);
        }
        if (op.options?.dependencies) {
          await this.addDependencies(op.key, op.options.dependencies);
        }
      }

      const results = await pipeline.exec();
      const success = results?.every(([error, result]) => !error && result === 'OK') ?? false;

      if (success) {
        this.updateMetrics('sets');
      } else {
        this.updateMetrics('errors');
      }

      return success;
    } catch (error) {
      this.updateMetrics('errors');
      logger.error('Cache mset error:', error);
      return false;
    }
  }

  // Cache invalidation by tags
  private async addTags(key: string, tags: string[]): Promise<void> {
    const client = this.getClient();
    const pipeline = client.pipeline();

    for (const tag of tags) {
      const tagKey = this.buildKey(`tags:${tag}`);
      pipeline.sadd(tagKey, key);
      pipeline.expire(tagKey, CACHE_TTL.VERY_LONG); // Tags expire after 24 hours
    }

    await pipeline.exec();
  }

  private async removeTags(key: string): Promise<void> {
    const client = this.getClient();
    const tagPattern = this.buildKey('tags:*');

    const tagKeys = await client.keys(tagPattern);
    if (tagKeys.length === 0) return;

    const pipeline = client.pipeline();
    for (const tagKey of tagKeys) {
      pipeline.srem(tagKey, key);
    }

    await pipeline.exec();
  }

  async invalidateByTag(tag: string): Promise<number> {
    try {
      const client = this.getClient();
      const tagKey = this.buildKey(`tags:${tag}`);

      const keys = await client.smembers(tagKey);
      if (keys.length === 0) return 0;

      const fullKeys = keys.map(key => this.buildKey(key));
      const pipeline = client.pipeline();

      for (const fullKey of fullKeys) {
        pipeline.del(fullKey);
      }

      pipeline.del(tagKey); // Remove the tag set itself

      const results = await pipeline.exec();
      const deletedCount = results?.filter(([error, result]) => !error && result === 1).length ?? 0;

      logger.info(`Invalidated ${deletedCount} cache entries by tag: ${tag}`);
      return deletedCount;
    } catch (error) {
      this.updateMetrics('errors');
      logger.error(`Cache invalidation by tag error for ${tag}:`, error);
      return 0;
    }
  }

  // Cache invalidation by pattern
  async invalidateByPattern(pattern: string): Promise<number> {
    try {
      const client = this.getClient();
      const fullPattern = this.buildKey(pattern);

      const keys = await client.keys(fullPattern);
      if (keys.length === 0) return 0;

      const result = await client.del(...keys);

      logger.info(`Invalidated ${result} cache entries by pattern: ${pattern}`);
      return result;
    } catch (error) {
      this.updateMetrics('errors');
      logger.error(`Cache invalidation by pattern error for ${pattern}:`, error);
      return 0;
    }
  }

  // Dependencies management
  private async addDependencies(key: string, dependencies: string[]): Promise<void> {
    const client = this.getClient();
    const depKey = this.buildKey(`deps:${key}`);

    await client.sadd(depKey, ...dependencies);
    await client.expire(depKey, CACHE_TTL.VERY_LONG);
  }

  private async removeDependencies(key: string): Promise<void> {
    const client = this.getClient();
    const depKey = this.buildKey(`deps:${key}`);

    await client.del(depKey);
  }

  async invalidateByDependency(dependency: string): Promise<number> {
    try {
      const client = this.getClient();
      const depPattern = this.buildKey('deps:*');

      const depKeys = await client.keys(depPattern);
      let invalidatedCount = 0;

      for (const depKey of depKeys) {
        const hasDependency = await client.sismember(depKey, dependency);
        if (hasDependency) {
          const originalKey = depKey.replace(this.buildKey('deps:'), '');
          const deleted = await this.delete(originalKey);
          if (deleted) invalidatedCount++;
        }
      }

      logger.info(`Invalidated ${invalidatedCount} cache entries by dependency: ${dependency}`);
      return invalidatedCount;
    } catch (error) {
      this.updateMetrics('errors');
      logger.error(`Cache invalidation by dependency error for ${dependency}:`, error);
      return 0;
    }
  }

  // Cache management
  async clear(): Promise<boolean> {
    try {
      const client = this.getClient();
      const pattern = this.buildKey('*');

      const keys = await client.keys(pattern);
      if (keys.length === 0) return true;

      const result = await client.del(...keys);

      // Reset metrics
      this.metrics = {
        hits: 0,
        misses: 0,
        sets: 0,
        deletes: 0,
        errors: 0,
        totalOperations: 0
      };

      logger.info(`Cleared ${result} cache entries`);
      return true;
    } catch (error) {
      this.updateMetrics('errors');
      logger.error('Cache clear error:', error);
      return false;
    }
  }

  async size(): Promise<number> {
    try {
      const client = this.getClient();
      const pattern = this.buildKey('*');

      const keys = await client.keys(pattern);
      return keys.length;
    } catch (error) {
      this.updateMetrics('errors');
      logger.error('Cache size error:', error);
      return 0;
    }
  }

  // Metrics and monitoring
  getMetrics(): CacheMetrics {
    return { ...this.metrics };
  }

  getHitRate(): number {
    const total = this.metrics.hits + this.metrics.misses;
    return total > 0 ? this.metrics.hits / total : 0;
  }

  async healthCheck(): Promise<boolean> {
    try {
      const testKey = this.buildKey('health:check');
      const testValue = Date.now().toString();

      await this.set(testKey, testValue, { ttl: 60 });
      const retrieved = await this.get<string>(testKey);
      await this.delete(testKey);

      return retrieved === testValue;
    } catch (error) {
      logger.error('Cache health check failed:', error);
      return false;
    }
  }

  // Utility methods
  async increment(key: string, amount = 1): Promise<number> {
    try {
      const client = this.getClient();
      const fullKey = this.buildKey(key);

      return await client.incrby(fullKey, amount);
    } catch (error) {
      this.updateMetrics('errors');
      logger.error(`Cache increment error for key ${key}:`, error);
      throw error;
    }
  }

  async decrement(key: string, amount = 1): Promise<number> {
    return this.increment(key, -amount);
  }
}

// Export singleton instance
export const cacheService = CacheService.getInstance();

// Export convenience functions
export const cache = {
  get: <T>(key: string) => cacheService.get<T>(key),
  set: <T>(key: string, value: T, options?: CacheOptions) => cacheService.set(key, value, options),
  delete: (key: string) => cacheService.delete(key),
  exists: (key: string) => cacheService.exists(key),
  clear: () => cacheService.clear(),
  invalidateByTag: (tag: string) => cacheService.invalidateByTag(tag),
  invalidateByPattern: (pattern: string) => cacheService.invalidateByPattern(pattern),
  metrics: () => cacheService.getMetrics(),
  hitRate: () => cacheService.getHitRate()
};

// Export types and constants

export { CacheService };