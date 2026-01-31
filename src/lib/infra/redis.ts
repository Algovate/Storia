import Redis from 'ioredis';
import { logger } from './logger';

interface RedisConfig {
  url?: string;
  host?: string;
  port?: number;
  password?: string;
  db?: number;
  maxRetriesPerRequest?: number;
  retryDelayOnFailover?: number;
  enableReadyCheck?: boolean;

  lazyConnect?: boolean;
}

class RedisManager {
  private static instance: RedisManager;
  private client: Redis | null = null;
  private subscriber: Redis | null = null;
  private publisher: Redis | null = null;
  private isConnected = false;

  private constructor() { }

  static getInstance(): RedisManager {
    if (!RedisManager.instance) {
      RedisManager.instance = new RedisManager();
    }
    return RedisManager.instance;
  }

  async connect(): Promise<void> {
    if (this.isConnected) {
      return;
    }

    try {
      const config = this.getConfig();

      // Create main client
      this.client = new Redis(config);

      // Create separate connections for pub/sub
      this.subscriber = new Redis(config);
      this.publisher = new Redis(config);

      // Set up event handlers
      this.setupEventHandlers(this.client, 'main');
      this.setupEventHandlers(this.subscriber, 'subscriber');
      this.setupEventHandlers(this.publisher, 'publisher');

      // Wait for connections
      await Promise.all([
        this.client.ping(),
        this.subscriber.ping(),
        this.publisher.ping()
      ]);

      this.isConnected = true;
      logger.info('Redis connections established successfully');
    } catch (error) {
      logger.error('Failed to connect to Redis:', error);
      throw new Error(`Redis connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private getConfig(): RedisConfig {
    const redisUrl = process.env.REDIS_URL;

    if (redisUrl) {
      return {
        url: redisUrl,
        maxRetriesPerRequest: 3,
        retryDelayOnFailover: 100,
        enableReadyCheck: true,
        lazyConnect: true
      };
    }

    // Fallback to individual config options
    return {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD,
      db: parseInt(process.env.REDIS_DB || '0'),
      maxRetriesPerRequest: 3,
      retryDelayOnFailover: 100,
      enableReadyCheck: true,
      lazyConnect: true
    };
  }

  private setupEventHandlers(client: Redis, clientType: string): void {
    client.on('connect', () => {
      logger.info(`Redis ${clientType} client connected`);
    });

    client.on('ready', () => {
      logger.info(`Redis ${clientType} client ready`);
    });

    client.on('error', (error) => {
      logger.error(`Redis ${clientType} client error:`, error);
    });

    client.on('close', () => {
      logger.warn(`Redis ${clientType} client connection closed`);
    });

    client.on('reconnecting', () => {
      logger.info(`Redis ${clientType} client reconnecting`);
    });
  }

  getClient(): Redis {
    if (!this.client || !this.isConnected) {
      throw new Error('Redis client not connected. Call connect() first.');
    }
    return this.client;
  }

  getSubscriber(): Redis {
    if (!this.subscriber || !this.isConnected) {
      throw new Error('Redis subscriber not connected. Call connect() first.');
    }
    return this.subscriber;
  }

  getPublisher(): Redis {
    if (!this.publisher || !this.isConnected) {
      throw new Error('Redis publisher not connected. Call connect() first.');
    }
    return this.publisher;
  }

  async healthCheck(): Promise<boolean> {
    try {
      if (!this.client) return false;

      const result = await this.client.ping();
      return result === 'PONG';
    } catch (error) {
      logger.error('Redis health check failed:', error);
      return false;
    }
  }

  async disconnect(): Promise<void> {
    try {
      const disconnectPromises = [];

      if (this.client) {
        disconnectPromises.push(this.client.disconnect());
      }

      if (this.subscriber) {
        disconnectPromises.push(this.subscriber.disconnect());
      }

      if (this.publisher) {
        disconnectPromises.push(this.publisher.disconnect());
      }

      await Promise.all(disconnectPromises);

      this.client = null;
      this.subscriber = null;
      this.publisher = null;
      this.isConnected = false;

      logger.info('Redis connections closed successfully');
    } catch (error) {
      logger.error('Error disconnecting from Redis:', error);
      throw error;
    }
  }

  isHealthy(): boolean {
    return this.isConnected && this.client !== null;
  }
}

// Export singleton instance
export const redisManager = RedisManager.getInstance();

// Export Redis client getter for convenience
export const getRedisClient = () => redisManager.getClient();
export const getRedisSubscriber = () => redisManager.getSubscriber();
export const getRedisPublisher = () => redisManager.getPublisher();

// Export types
export type { RedisConfig };
export { Redis };