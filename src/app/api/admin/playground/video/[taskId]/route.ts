
import { NextResponse } from "next/server";
import { isGPTProtoModel, downloadGPTProtoVideo } from "@/lib/video/adapters/gptproto/utils";

export async function GET(
    request: Request,
    { params }: { params: Promise<{ taskId: string }> }
) {
    try {
        const { taskId } = await params;
        const { searchParams } = new URL(request.url);
        const model = searchParams.get("model");

        // Check if this is a GPTProto video
        if (model && isGPTProtoModel(model)) {
            const apiKey = process.env.GPTPROTO_API_KEY;
            if (!apiKey) {
                return NextResponse.json(
                    { error: "GPTPROTO_API_KEY not configured" },
                    { status: 500 }
                );
            }

            console.log(`[Playground] Proxying GPTProto video: ${taskId}`);
            const videoBuffer = await downloadGPTProtoVideo(taskId, apiKey);

            return new NextResponse(new Uint8Array(videoBuffer), {
                headers: {
                    'Content-Type': 'video/mp4',
                    'Cache-Control': 'public, max-age=31536000',
                    'Content-Length': String(videoBuffer.byteLength),
                },
            });
        }

        // For non-GPTProto videos, just redirect to the original URL
        return NextResponse.json(
            { error: "Only GPTProto videos need proxying" },
            { status: 400 }
        );

    } catch (error) {
        console.error("[Playground] Video proxy error:", error);
        return NextResponse.json(
            { error: "Failed to proxy video" },
            { status: 500 }
        );
    }
}
