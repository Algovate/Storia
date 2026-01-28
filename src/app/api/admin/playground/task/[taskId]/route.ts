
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
        const model = searchParams.get("model");

        if (!model) {
            return NextResponse.json(
                { error: "Model parameter is required" },
                { status: 400 }
            );
        }

        // Get the appropriate adapter for the model
        const adapter = getVideoAdapter(model);

        if (!adapter) {
            return NextResponse.json(
                { error: `No adapter found for model: ${model}` },
                { status: 400 }
            );
        }

        if (!adapter.checkStatus) {
            return NextResponse.json(
                { error: "Model does not support status checking" },
                { status: 400 }
            );
        }

        const status = await adapter.checkStatus(taskId);

        return NextResponse.json(status);
    } catch (error) {
        console.error("[Playground] Task status error:", error);
        return NextResponse.json(
            { error: "Failed to check task status" },
            { status: 500 }
        );
    }
}
