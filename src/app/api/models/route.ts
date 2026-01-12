import { NextRequest, NextResponse } from "next/server";
import { getAllModels, getActiveModels } from "@/lib/models/registry";

export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams;
    const type = searchParams.get("type");
    const admin = searchParams.get("admin") === "true";

    // If active filtering is requested (default for UI)
    if (!admin) {
        const models = getActiveModels(type as any);
        return NextResponse.json({ models });
    }

    // Admin view gets everything
    const models = getAllModels();
    if (type) {
        const filtered = models.filter(m => m.type === type);
        return NextResponse.json({ models: filtered });
    }

    return NextResponse.json({ models });
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { id, enabled } = body;

        if (!id || typeof enabled !== "boolean") {
            return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
        }

        // Import dynamically to avoid circular dependencies if any (though status.ts is leaf)
        const { setModelStatus } = await import("@/lib/models/status");
        setModelStatus(id, enabled);

        return NextResponse.json({ success: true, id, enabled });
    } catch (error) {
        console.error("Failed to update model status:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
