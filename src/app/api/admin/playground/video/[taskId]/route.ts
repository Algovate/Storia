import { NextResponse } from "next/server";
import { YunwuClient } from "@/lib/video/adapters/yunwu/client";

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
                { error: "Missing model query parameter" },
                { status: 400 }
            );
        }

        let content: Buffer;

        if (model.startsWith("apimart")) {
            const { getVideoAdapter } = await import("@/lib/video/adapters/index");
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
                    { error: `Adapter for model ${model} does not support status checks` },
                    { status: 400 }
                );
            }

            const status = await adapter.checkStatus(taskId);
            if (status.status !== "completed" || !status.assetUrl) {
                return NextResponse.json(
                    { error: `Video not ready. Status: ${status.status}` },
                    { status: 409 }
                );
            }

            const videoRes = await fetch(status.assetUrl);
            if (!videoRes.ok) {
                throw new Error(`Failed to fetch video content: ${videoRes.statusText}`);
            }
            const arrayBuffer = await videoRes.arrayBuffer();
            content = Buffer.from(arrayBuffer);
        } else if (model.startsWith("yunwu") || model.startsWith("veo")) {
            const client = new YunwuClient();
            content = await client.downloadVideoContent(taskId);
        } else {
            return NextResponse.json(
                { error: `Unsupported model for proxy: ${model}` },
                { status: 400 }
            );
        }

        return new NextResponse(new Uint8Array(content), {
            headers: {
                "Content-Type": "video/mp4",
                "Cache-Control": "public, max-age=31536000",
                "Content-Length": String(content.byteLength),
            },
        });

    } catch (error) {
        console.error("[Playground] Video proxy error:", error);
        return NextResponse.json(
            { error: "Failed to proxy video" },
            { status: 500 }
        );
    }
}
