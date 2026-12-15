import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { DB_OMIT } from "@/lib/db-omit";

function createClient() {
  // pg already treats sslmode=require as verify-full; saying so outright keeps that behaviour
  // and stops the warning it prints on every cold start.
  const connectionString = process.env.DATABASE_URL?.replace(/sslmode=(prefer|require|verify-ca)\b/, "sslmode=verify-full");
  const adapter = new PrismaPg({ connectionString });
  // Profile and place photos are stored in the database; never load them unless asked for.
  return new PrismaClient({ adapter, omit: DB_OMIT });
}

const globalForPrisma = globalThis as unknown as { prisma?: ReturnType<typeof createClient> };

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
