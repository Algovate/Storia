import { defineConfig } from "prisma/config";
import { config as loadEnv } from "dotenv";

loadEnv();

/**
 * Prisma configuration file
 * 
 * This file replaces the deprecated `package.json#prisma` configuration.
 * The seed command is now configured here instead of in package.json.
 */
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "npx tsx prisma/seed.ts",
  },
});
