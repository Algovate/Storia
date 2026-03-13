import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { requireAdmin } from "@/lib/auth/utils";
import { handleApiError, noContentResponse, successResponse } from "@/lib/api/utils";

interface UpdateApiTokenBody {
    isActive?: boolean;
}

// PATCH /api/admin/api-tokens/:id - Enable/disable token
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> },
) {
    try {
        const authResult = await requireAdmin();
        if (authResult instanceof NextResponse) return authResult;

        const { id } = await params;
        const body = (await request.json().catch(() => ({}))) as UpdateApiTokenBody;

        if (typeof body.isActive !== "boolean") {
            return NextResponse.json({ error: "isActive must be boolean" }, { status: 400 });
        }

        const updated = await prisma.apiToken.update({
            where: { id },
            data: { isActive: body.isActive },
            select: {
                id: true,
                isActive: true,
                updatedAt: true,
            },
        });

        return successResponse({ token: updated });
    } catch (error) {
        return handleApiError(error, "update api token");
    }
}

// DELETE /api/admin/api-tokens/:id - Revoke token
export async function DELETE(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> },
) {
    try {
        const authResult = await requireAdmin();
        if (authResult instanceof NextResponse) return authResult;

        const { id } = await params;
        await prisma.apiToken.delete({
            where: { id },
        });

        return noContentResponse();
    } catch (error) {
        return handleApiError(error, "delete api token");
    }
}
