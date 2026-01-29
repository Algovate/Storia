import { NextResponse } from "next/server";
import "@/lib/video/adapters/loadAdapters";
import { getVideoAdapter } from "@/lib/video/adapters";
import { getGPTProtoAdapterName, isGPTProtoModel } from "@/lib/video/adapters/gptproto/utils";

export async function GET(
    request: Request,
    { params }: { params: Promise<{ taskId: string }> }
) {
    try {
        const { taskId } = await params;
        const { searchParams } = new URL(request.url);
        let model = searchParams.get("model") || "";

        // Convert GPTProto model names to adapter names if needed
        if (isGPTProtoModel(model)) {
            model = getGPTProtoAdapterName(model);
        }

        const adapter = getVideoAdapter(model);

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
