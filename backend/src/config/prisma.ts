import { PrismaClient } from "@prisma/client";

// Reuse a single PrismaClient instance across the app (recommended by Prisma docs)
const prisma = new PrismaClient({
  log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
});

export default prisma;
