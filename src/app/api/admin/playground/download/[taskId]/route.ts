
import { NextResponse } from "next/server";
import { YunwuClient } from "@/lib/video/adapters/yunwu/client";
import { isGPTProtoModel, downloadGPTProtoVideo } from "@/lib/video/adapters/gptproto/utils";

export async function GET(
    request: Request,
    { params }: { params: Promise<any> }
) {
    try {
        const { taskId } = await params;
        const { searchParams } = new URL(request.url);
        const model = searchParams.get("model");

        let content: Buffer;

        // Determine which provider to use based on the model
        if (model && isGPTProtoModel(model)) {
            // GPTProto videos: Download with authentication
            const apiKey = process.env.GPTPROTO_API_KEY;
            if (!apiKey) {
                return NextResponse.json(
                    { error: "GPTPROTO_API_KEY not configured" },
                    { status: 500 }
                );
            }

            console.log(`[Playground] Downloading GPTProto video: ${taskId}`);
            content = await downloadGPTProtoVideo(taskId, apiKey);
            console.log(`[Playground] Successfully downloaded GPTProto video: ${content.length} bytes`);

        } else {
            // Yunwu and other videos: Use Yunwu client
            console.log(`[Playground] Downloading Yunwu video: ${taskId}`);
            const client = new YunwuClient();
            content = await client.downloadVideoContent(taskId);
        }

        if (!content || content.length === 0) {
            return NextResponse.json(
                { error: "Downloaded video is empty" },
                { status: 500 }
            );
        }

        return new NextResponse(content as any, {
            headers: {
                "Content-Type": "video/mp4",
                "Content-Disposition": `attachment; filename="generated-video-${taskId}.mp4"`,
                "Content-Length": String(content.length),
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
