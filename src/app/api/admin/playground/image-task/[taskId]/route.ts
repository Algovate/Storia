
import { NextResponse } from "next/server";
import { providers } from "@/lib/ai/providers";
import { ApimartProvider } from "@/lib/ai/providers/apimart";

export async function GET(
    request: Request,
    { params }: { params: Promise<{ taskId: string }> }
) {
    try {
        const { taskId } = await params;

        // Use the shared ApimartProvider instance
        const provider = providers.apimart;

        if (!(provider instanceof ApimartProvider)) {
            return NextResponse.json(
                { error: "Apimart provider is not properly configured" },
                { status: 500 }
            );
        }

        const status = await provider.checkImageStatus(taskId);

        return NextResponse.json(status);
    } catch (error) {
        console.error("[Playground] Image task status error:", error);
        return NextResponse.json(
            { error: "Failed to check image task status" },
            { status: 500 }
        );
    }
}
