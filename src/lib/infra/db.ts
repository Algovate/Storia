import { PrismaClient } from "@prisma/client";
import * as fs from "node:fs";
import * as path from "node:path";

const globalForPrisma = globalThis as unknown as {
    prisma: PrismaClient | undefined;
};

function resolveSqliteDatasourceUrl(): string | undefined {
    const rawUrl = process.env.DATABASE_URL;
    if (!rawUrl || !rawUrl.startsWith("file:")) return undefined;

    const sqlitePath = rawUrl.slice("file:".length);
    if (!sqlitePath || sqlitePath === ":memory:") return undefined;

    // Already absolute path
    if (path.isAbsolute(sqlitePath)) {
        return rawUrl;
    }

    const candidateBases = [
        process.cwd(),
        path.resolve(process.cwd(), ".."),
        path.resolve(process.cwd(), "../.."),
        path.resolve(process.cwd(), "../../.."),
    ];

    for (const base of candidateBases) {
        const candidate = path.resolve(base, sqlitePath);
        if (fs.existsSync(candidate)) {
            return `file:${candidate}`;
        }
    }

    // Fallback to cwd-based path and ensure parent directory exists.
    const fallbackPath = path.resolve(process.cwd(), sqlitePath);
    const fallbackDir = path.dirname(fallbackPath);
    if (!fs.existsSync(fallbackDir)) {
        fs.mkdirSync(fallbackDir, { recursive: true });
    }

    return `file:${fallbackPath}`;
}

const sqliteUrlOverride = resolveSqliteDatasourceUrl();

export const prisma =
    globalForPrisma.prisma ??
    new PrismaClient({
        ...(sqliteUrlOverride ? { datasources: { db: { url: sqliteUrlOverride } } } : {}),
        log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
    });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default prisma;
