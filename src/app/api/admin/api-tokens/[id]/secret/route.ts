import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/utils";
import { handleApiError } from "@/lib/api/utils";

// GET /api/admin/api-tokens/:id/secret - Deprecated for security reasons.
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> },
) {
    try {
        const authResult = await requireAdmin();
        if (authResult instanceof NextResponse) return authResult;

        await params;
        return NextResponse.json(
            { error: "Plaintext tokens are only shown once at creation and are not stored." },
            { status: 410 },
        );
    } catch (error) {
        return handleApiError(error, "reveal api token");
    }
}
