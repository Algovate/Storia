import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
    prisma: PrismaClient | undefined;
};

function resolveSqliteDatasourceUrl(): string | undefined {
    const rawUrl = process.env.DATABASE_URL;
    if (!rawUrl || !rawUrl.startsWith("file:")) return undefined;

    const sqlitePath = rawUrl.slice("file:".length);
    if (!sqlitePath || sqlitePath === ":memory:") return undefined;

    // Already absolute SQLite file URL path
    if (sqlitePath.startsWith("/")) {
        return rawUrl;
    }

    // Resolve relative sqlite path against likely project roots without importing node:fs/path.
    const baseDirs = Array.from(
        new Set(
            [process.env.INIT_CWD, process.env.PWD].filter((value): value is string => Boolean(value))
        )
    );

    for (const baseDir of baseDirs) {
        try {
            const normalizedBase = baseDir.endsWith("/") ? baseDir : `${baseDir}/`;
            const resolved = new URL(sqlitePath, `file://${normalizedBase}`);
            if (resolved.protocol === "file:") {
                return `file:${resolved.pathname}`;
            }
        } catch {
            // Try next baseDir
        }
    }

    return rawUrl;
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
