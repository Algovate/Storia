
import { NextResponse } from "next/server";
import { YunwuClient } from "@/lib/video/adapters/yunwu/client";

export async function GET(
    request: Request,
    { params }: { params: Promise<{ taskId: string }> }
) {
    try {
        const { taskId } = await params;
        const client = new YunwuClient(); // API key loaded from env

        const content = await client.downloadVideoContent(taskId);

        return new NextResponse(content as any, {
            headers: {
                "Content-Type": "video/mp4",
                "Content-Disposition": `attachment; filename="generated-video-${taskId}.mp4"`,
            },
        });
    } catch (error) {
        console.error("[Playground] Download error:", error);
        return NextResponse.json(
            { error: "Failed to download video" },
            { status: 500 }
        );
    }
}
