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

interface CreateApiTokenInput {
    name: string;
    userId: string;
    expiresAt: Date | null;
}

const TOKEN_USER_SELECT = {
    id: true,
    email: true,
    name: true,
    role: true,
} as const;

const TOKEN_CREATED_BY_SELECT = {
    id: true,
    email: true,
    name: true,
} as const;

const TOKEN_LIST_SELECT = {
    id: true,
    name: true,
    tokenPrefix: true,
    isActive: true,
    expiresAt: true,
    lastUsedAt: true,
    createdAt: true,
    updatedAt: true,
    user: {
        select: TOKEN_USER_SELECT,
    },
    createdBy: {
        select: TOKEN_CREATED_BY_SELECT,
    },
} as const;

const TOKEN_CREATE_SELECT = {
    id: true,
    name: true,
    tokenPrefix: true,
    isActive: true,
    expiresAt: true,
    createdAt: true,
    user: {
        select: TOKEN_USER_SELECT,
    },
} as const;

function toCreatedTokenPayload(created: {
    id: string;
    name: string;
    tokenPrefix: string;
    isActive: boolean;
    expiresAt: Date | null;
    createdAt: Date;
    user: {
        id: string;
        email: string;
        name: string | null;
        role: string;
    };
}) {
    return {
        id: created.id,
        name: created.name,
        tokenPrefix: created.tokenPrefix,
        isActive: created.isActive,
        expiresAt: created.expiresAt,
        createdAt: created.createdAt,
        user: created.user,
    };
}

function parseCreateApiTokenInput(body: CreateApiTokenBody): CreateApiTokenInput | NextResponse {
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

    return { name, userId, expiresAt };
}

// GET /api/admin/api-tokens - List all API tokens (Admin only)
export async function GET() {
    try {
        const authResult = await requireAdmin();
        if (authResult instanceof NextResponse) return authResult;

        const tokens = await prisma.apiToken.findMany({
            orderBy: { createdAt: "desc" },
            select: TOKEN_LIST_SELECT,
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
        const parsedInput = parseCreateApiTokenInput(body);
        if (parsedInput instanceof NextResponse) return parsedInput;

        const { name, userId, expiresAt } = parsedInput;
        const [mappedUser, creatorUser] = await Promise.all([
            prisma.user.findUnique({
                where: { id: userId },
                select: { id: true },
            }),
            prisma.user.findUnique({
                where: { id: authResult.id },
                select: { id: true },
            }),
        ]);
        if (!mappedUser) {
            return NextResponse.json({ error: "Mapped user not found" }, { status: 404 });
        }

        if (!creatorUser) {
            return NextResponse.json(
                { error: "Current admin user not found. Please sign out and sign in again." },
                { status: 401 },
            );
        }

        const rawToken = generateApiTokenValue();
        const tokenHash = hashApiToken(rawToken);
        const tokenPrefix = toTokenPrefix(rawToken);

        const created = await prisma.apiToken.create({
            data: {
                name,
                tokenHash,
                tokenPrefix,
                userId,
                createdByUserId: creatorUser.id,
                expiresAt,
            },
            select: TOKEN_CREATE_SELECT,
        });

        return successResponse(
            {
                token: toCreatedTokenPayload(created),
                plaintextToken: rawToken,
            },
            201,
        );
    } catch (error) {
        return handleApiError(error, "create api token");
    }
}
