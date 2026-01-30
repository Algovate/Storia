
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
        } else if (model && model.startsWith("apimart")) {
            // Apimart videos: Use adapter to get URL then download
            console.log(`[Playground] Downloading Apimart video: ${taskId} (${model})`);
            const { getVideoAdapter } = await import("@/lib/video/adapters/index");
            const adapter = getVideoAdapter(model);
            if (!adapter.checkStatus) {
                throw new Error(`Adapter for model ${model} does not support status checks`);
            }
            const status = await adapter.checkStatus(taskId);

            if (status.status !== "completed" || !status.assetUrl) {
                throw new Error(`Apimart video not ready or URL missing. Status: ${status.status}`);
            }

            console.log(`[Playground] Fetching Apimart video from: ${status.assetUrl}`);
            const videoRes = await fetch(status.assetUrl);
            if (!videoRes.ok) {
                throw new Error(`Failed to fetch video content: ${videoRes.statusText}`);
            }
            const arrayBuffer = await videoRes.arrayBuffer();
            content = Buffer.from(arrayBuffer);

        } else if (model && (model.startsWith("yunwu") || model === "sora-2" || model === "sora-2-all" || model.startsWith("veo"))) {
            // Yunwu videos: Use Yunwu client
            console.log(`[Playground] Downloading Yunwu video: ${taskId}`);
            const client = new YunwuClient();
            content = await client.downloadVideoContent(taskId);

        } else {
            console.error(`[Playground] Unsupported model for download: ${model}`);
            return NextResponse.json(
                { error: `Unsupported model for download: ${model || "unknown"}` },
                { status: 400 }
            );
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
