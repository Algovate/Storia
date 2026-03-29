import { NextResponse } from "next/server";
import "@/lib/video/adapters/loadAdapters";
import { getVideoAdapter } from "@/lib/video/adapters";

export async function GET(
    request: Request,
    { params }: { params: Promise<{ taskId: string }> }
) {
    try {
        const { taskId } = await params;
        const { searchParams } = new URL(request.url);
        const model = searchParams.get("model") || "";

        if (!model) {
            return NextResponse.json(
                { error: "Missing model query parameter" },
                { status: 400 }
            );
        }

        let adapter;
        try {
            adapter = getVideoAdapter(model);
        } catch (error) {
            return NextResponse.json(
                { error: error instanceof Error ? error.message : "Unsupported model" },
                { status: 400 }
            );
        }

        if (!adapter.checkStatus) {
            return NextResponse.json(
                { error: "Adapter does not support status checking" },
                { status: 400 }
            );
        }

        const status = await adapter.checkStatus(taskId);

        return NextResponse.json(status);
    } catch (error) {
        console.error("[Playground] Task status error:", error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "Failed to check status" },
            { status: 500 }
        );
    }
}
