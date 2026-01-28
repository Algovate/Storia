
import { NextResponse } from "next/server";
import "@/lib/video/adapters/loadAdapters";
import { getVideoAdapter } from "@/lib/video/adapters";

export async function GET(
    request: Request,
    { params }: { params: Promise<{ taskId: string }> }
) {
    try {
        const { taskId } = await params;

        // Use Yunwu adapter specifically since we know this is for the playground video task
        // In a more generic implementation, we might need to store provider info with the task ID
        const adapter = getVideoAdapter("yunwu-sora-2");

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
