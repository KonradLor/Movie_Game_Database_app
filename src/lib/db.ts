import { PrismaClient } from "@prisma/client";

function createClient() {
  return new PrismaClient({
    // Įkeltas plakatas (iki ~300 KB) į sąrašų užklausas netraukiamas; jį pasiima tik
    // /api/media/[id]/poster, aiškiai nurodydamas select.
    omit: { mediaItem: { localPoster: true } },
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

// Singleton, kad dev re-load metu nesukurtu daug prisijungimu
const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createClient> | undefined;
};

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
