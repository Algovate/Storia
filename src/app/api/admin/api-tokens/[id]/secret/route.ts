import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { requireAdmin } from "@/lib/auth/utils";
import { handleApiError, successResponse } from "@/lib/api/utils";

// GET /api/admin/api-tokens/:id/secret - Reveal plaintext token
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> },
) {
    try {
        const authResult = await requireAdmin();
        if (authResult instanceof NextResponse) return authResult;

        const { id } = await params;
        const token = await prisma.apiToken.findUnique({
            where: { id },
            select: {
                id: true,
                tokenPlaintext: true,
            },
        });

        if (!token) {
            return NextResponse.json({ error: "Token not found" }, { status: 404 });
        }

        return successResponse({ id: token.id, plaintextToken: token.tokenPlaintext });
    } catch (error) {
        return handleApiError(error, "reveal api token");
    }
}
