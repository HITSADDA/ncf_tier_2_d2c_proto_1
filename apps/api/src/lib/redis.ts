import Redis from "ioredis";
import { env } from "../env";

export const redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  lazyConnect: false,
});

redis.on("error", (err) => {
  // Log and continue: Redis is a cache, never fatal to boot.
  // Callers that need Redis handle failures explicitly where it matters.
  console.error("[redis] error:", err.message);
});

export default redis;
