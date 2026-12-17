import type { Server } from "socket.io";

export interface KeyValueCache {
  get<T>(key: string): T | null;
  set<T>(key: string, value: T, ttlMs: number): void;
  del(key: string): void;
}

class InMemoryKeyValueCache implements KeyValueCache {
  private readonly store = new Map<string, { value: unknown; expiresAt: number }>();

  get<T>(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlMs: number): void {
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  del(key: string): void {
    this.store.delete(key);
  }
}

export const sharedCache: KeyValueCache = new InMemoryKeyValueCache();

export const isRedisConfigured = (): boolean => Boolean(process.env.REDIS_URL?.trim());

export const configureSocketRedisAdapterIfEnabled = async (
  io: Server
): Promise<void> => {
  const redisUrl = process.env.REDIS_URL?.trim();
  if (!redisUrl) return;

  try {
    // Dynamic optional import so single-instance deployments work without Redis packages
    const [{ createClient }, { createAdapter }] = await Promise.all([
      import("redis" as string),
      import("@socket.io/redis-adapter" as string),
    ]);
    const pubClient = createClient({ url: redisUrl });
    const subClient = pubClient.duplicate();
    await Promise.all([pubClient.connect(), subClient.connect()]);
    io.adapter(createAdapter(pubClient, subClient));
    console.log("Socket.IO Redis adapter enabled");
  } catch (error) {
    console.warn(
      "REDIS_URL is set, but Redis adapter could not be initialized. Falling back to in-memory Socket.IO adapter.",
      error instanceof Error ? error.message : error
    );
  }
};
