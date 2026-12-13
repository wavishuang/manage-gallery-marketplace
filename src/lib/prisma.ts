import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function isCloudflareWorkersRuntime(): boolean {
  return (
    (typeof navigator !== "undefined" &&
      navigator.userAgent === "Cloudflare-Workers") ||
    typeof (globalThis as { WebSocketPair?: unknown }).WebSocketPair !==
      "undefined"
  );
}

function createPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("Missing DATABASE_URL environment variable.");
  }

  const isEdgeWorker = isCloudflareWorkersRuntime();
  const pool = new Pool({
    connectionString,
    // Cloudflare Workers isolates cannot share TCP sockets across requests:
    // maxUses: 1 retires each connection immediately after use so subsequent
    // requests always open a fresh socket inside their own request context.
    max: isEdgeWorker ? 5 : 10,
    ...(isEdgeWorker ? { maxUses: 1, idleTimeoutMillis: 1000 } : {}),
    allowExitOnIdle: true,
    ssl: isEdgeWorker
      ? false
      : connectionString.includes("supabase.com")
        ? { rejectUnauthorized: false }
        : undefined,
  });

  const adapter = new PrismaPg(pool);
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

function getPrismaInstance(): PrismaClient {
  if (isCloudflareWorkersRuntime()) {
    return createPrismaClient();
  }
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createPrismaClient();
  }
  return globalForPrisma.prisma;
}

export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = getPrismaInstance();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
