import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { requireAdmin } from "@/lib/auth/utils";
import { handleApiError, successResponse } from "@/lib/api/utils";
import { generateApiTokenValue, hashApiToken, toTokenPrefix } from "@/lib/auth/apiToken";

interface CreateApiTokenBody {
    name?: string;
    userId?: string;
    expiresAt?: string | null;
}

// GET /api/admin/api-tokens - List all API tokens (Admin only)
export async function GET() {
    try {
        const authResult = await requireAdmin();
        if (authResult instanceof NextResponse) return authResult;

        const tokens = await prisma.apiToken.findMany({
            orderBy: { createdAt: "desc" },
            select: {
                id: true,
                name: true,
                tokenPrefix: true,
                isActive: true,
                expiresAt: true,
                lastUsedAt: true,
                createdAt: true,
                updatedAt: true,
                user: {
                    select: {
                        id: true,
                        email: true,
                        name: true,
                        role: true,
                    },
                },
                createdBy: {
                    select: {
                        id: true,
                        email: true,
                        name: true,
                    },
                },
            },
        });

        return successResponse({ tokens });
    } catch (error) {
        return handleApiError(error, "fetch api tokens");
    }
}

// POST /api/admin/api-tokens - Create API token (Admin only)
export async function POST(request: NextRequest) {
    try {
        const authResult = await requireAdmin();
        if (authResult instanceof NextResponse) return authResult;

        const body = (await request.json().catch(() => ({}))) as CreateApiTokenBody;
        const name = (body.name || "").trim();
        const userId = (body.userId || "").trim();
        const expiresAtRaw = body.expiresAt;

        if (!name || !userId) {
            return NextResponse.json({ error: "name and userId are required" }, { status: 400 });
        }

        let expiresAt: Date | null = null;
        if (typeof expiresAtRaw === "string" && expiresAtRaw.trim()) {
            const parsed = new Date(expiresAtRaw);
            if (Number.isNaN(parsed.getTime())) {
                return NextResponse.json({ error: "Invalid expiresAt" }, { status: 400 });
            }
            expiresAt = parsed;
        }

        const mappedUser = await prisma.user.findUnique({
            where: { id: userId },
            select: { id: true },
        });
        if (!mappedUser) {
            return NextResponse.json({ error: "Mapped user not found" }, { status: 404 });
        }

        const rawToken = generateApiTokenValue();
        const tokenHash = hashApiToken(rawToken);
        const tokenPrefix = toTokenPrefix(rawToken);

        const created = await prisma.apiToken.create({
            data: {
                name,
                tokenHash,
                tokenPrefix,
                tokenPlaintext: rawToken,
                userId,
                createdByUserId: authResult.id,
                expiresAt,
            },
            select: {
                id: true,
                name: true,
                tokenPrefix: true,
                tokenPlaintext: true,
                isActive: true,
                expiresAt: true,
                createdAt: true,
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

        return successResponse(
            {
                token: {
                    id: created.id,
                    name: created.name,
                    tokenPrefix: created.tokenPrefix,
                    isActive: created.isActive,
                    expiresAt: created.expiresAt,
                    createdAt: created.createdAt,
                    user: created.user,
                },
                plaintextToken: created.tokenPlaintext,
            },
            201,
        );
    } catch (error) {
        return handleApiError(error, "create api token");
    }
}
