import { createHash, randomBytes } from "node:crypto";
import prisma from "@/lib/infra/db";

export interface ApiTokenPrincipal {
    user: {
        id: string;
        email: string;
        name: string | null;
        role: string;
    };
    tokenId: string;
}

const TOKEN_PREFIX = "st_";
const TOKEN_RANDOM_BYTES = 32;
const TOKEN_AUTH_ENABLED = process.env.STORIA_API_TOKEN_ENABLED !== "false";

export function parseApiTokenFromAuthorizationHeader(headerValue: string | null | undefined): string | null {
    if (!headerValue) return null;
    const trimmed = headerValue.trim();
    if (!trimmed.toLowerCase().startsWith("bearer ")) return null;
    const token = trimmed.slice(7).trim();
    return token || null;
}

export function hashApiToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
}

export function generateApiTokenValue(): string {
    return `${TOKEN_PREFIX}${randomBytes(TOKEN_RANDOM_BYTES).toString("hex")}`;
}

export function toTokenPrefix(token: string): string {
    return token.slice(0, 12);
}

export async function resolveApiTokenPrincipal(rawToken: string): Promise<ApiTokenPrincipal | null> {
    if (!TOKEN_AUTH_ENABLED) return null;

    const tokenHash = hashApiToken(rawToken);
    const now = new Date();

    const tokenRecord = await prisma.apiToken.findUnique({
        where: { tokenHash },
        select: {
            id: true,
            isActive: true,
            expiresAt: true,
            user: {
                select: {
                    id: true,
                    email: true,
                    name: true,
                    role: true,
                },
            },
        },
    });

    if (!tokenRecord || !tokenRecord.isActive) {
        return null;
    }

    if (tokenRecord.expiresAt && tokenRecord.expiresAt <= now) {
        return null;
    }

    await prisma.apiToken.update({
        where: { id: tokenRecord.id },
        data: { lastUsedAt: now },
    });

    return {
        user: tokenRecord.user,
        tokenId: tokenRecord.id,
    };
}
