import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { UnifiedAIClient } from "@/lib/ai/unifiedClient";
import { getTTSAdapter } from "@/lib/adapters/tts";
import { z } from "zod";

const unifiedAI = new UnifiedAIClient();

const testSchema = z.object({
    modelId: z.string(),
    modelType: z.enum(["image", "text", "tts", "video"]),
    prompt: z.string().optional(),
    text: z.string().optional(),
    aspectRatio: z.string().optional(),
    negativePrompt: z.string().optional(),
    temperature: z.number().optional(),
    maxTokens: z.number().optional(),
    voiceId: z.string().optional(),
    // Image specific
    referenceImages: z.array(z.object({
        data: z.string(),
        mimeType: z.string().optional(),
        label: z.string().optional(),
    })).optional(),
    // Video specific
    imageUrl: z.string().optional(),
    startFrame: z.string().optional(),
    endFrame: z.string().optional(),
    characterReference: z.string().optional(),
    duration: z.number().optional(),
    resolution: z.string().optional(),
    withAudio: z.boolean().optional(),
});

export async function POST(request: NextRequest): Promise<NextResponse> {
    try {
        const body = (await request.json()) as Record<string, unknown>;
        const params = testSchema.parse(body);

        const { modelId, modelType } = params;

        switch (modelType) {
            case "image": {
                if (!params.prompt) {
                    return NextResponse.json(
                        { error: "Prompt is required for image generation" },
                        { status: 400 }
                    );
                }

                try {
                    // Prepare reference images if provided
                    const referenceImages = params.referenceImages?.map(ref => ({
                        data: ref.data.includes(',') ? ref.data.split(',')[1] : ref.data, // Strip data URL prefix if present
                        mimeType: ref.mimeType,
                        label: ref.label,
                    }));

                    const result = await unifiedAI.models.generateImage({
                        prompt: params.prompt,
                        aspectRatio: params.aspectRatio || "1:1",
                        modelOverride: modelId,
                        referenceImages,
                    });

                    return NextResponse.json({
                        success: true,
                        type: "image",
                        data: {
                            imageData: result.imageData,
                            mimeType: result.mimeType,
                        },
                        debug: {
                            request: params,
                            response: { imageSize: result.imageData.length, mimeType: result.mimeType },
                        },
                    });
                } catch (error: unknown) {
                    const errorMessage = error instanceof Error ? error.message : "Image generation failed";
                    return NextResponse.json(
                        { error: errorMessage },
                        { status: 500 }
                    );
                }
            }

            case "text": {
                if (!params.prompt && !params.text) {
                    return NextResponse.json(
                        { error: "Prompt or text is required for text generation" },
                        { status: 400 }
                    );
                }

                try {
                    const result = await unifiedAI.models.generateContent({
                        model: modelId,
                        contents: [{ role: "user", parts: [{ text: params.prompt || params.text || "" }] }],
                        config: {
                            temperature: params.temperature ?? 0.7,
                            maxOutputTokens: params.maxTokens ?? 1024,
                        },
                    });

                    const text = result.text || "No response";

                    return NextResponse.json({
                        success: true,
                        type: "text",
                        data: {
                            text,
                        },
                        debug: {
                            request: params,
                            response: result,
                        },
                    });
                } catch (error: unknown) {
                    const errorMessage = error instanceof Error ? error.message : "Text generation failed";
                    return NextResponse.json(
                        { error: errorMessage },
                        { status: 500 }
                    );
                }
            }

            case "tts": {
                if (!params.text) {
                    return NextResponse.json(
                        { error: "Text is required for TTS" },
                        { status: 400 }
                    );
                }

                if (!params.voiceId) {
                    return NextResponse.json(
                        { error: "Voice ID is required for TTS" },
                        { status: 400 }
                    );
                }

                try {
                    // Determine TTS engine from model ID
                    let ttsEngine: "volcengine" | "gemini" | "alibaba" = "volcengine";
                    if (modelId.includes("gemini")) {
                        ttsEngine = "gemini";
                    } else if (modelId.includes("qwen") || modelId.includes("wan")) {
                        ttsEngine = "alibaba";
                    }

                    const adapter = getTTSAdapter(ttsEngine);
                    const result = await adapter.generateSpeech({
                        text: params.text,
                        voiceId: params.voiceId,
                    });

                    // Convert Buffer to base64 string
                    const audioDataBase64 = result.audioData.toString("base64");

                    // Map format to proper MIME type
                    let mimeType: string;
                    switch (result.format) {
                        case "mp3":
                            mimeType = "audio/mpeg";
                            break;
                        case "wav":
                            mimeType = "audio/wav";
                            break;
                        case "ogg":
                            mimeType = "audio/ogg";
                            break;
                        default:
                            // Fallback to MP3 for unknown formats
                            console.warn(`[TTS] Unknown audio format: ${result.format}, defaulting to audio/mpeg`);
                            mimeType = "audio/mpeg";
                    }

                    console.log(`[TTS Playground] Generated audio: format=${result.format}, mimeType=${mimeType}, size=${result.audioData.length}bytes`);

                    return NextResponse.json({
                        success: true,
                        type: "tts",
                        data: {
                            audioData: audioDataBase64,
                            mimeType,
                        },
                        debug: {
                            request: params,
                            response: { audioSize: result.audioData.length, duration: result.duration, format: result.format, mimeType },
                        },
                    });
                } catch (error: unknown) {
                    const errorMessage = error instanceof Error ? error.message : "TTS generation failed";
                    return NextResponse.json(
                        { error: errorMessage },
                        { status: 500 }
                    );
                }
            }

            case "video": {
                try {
                    // Process frame data - strip data URL prefix if present
                    const processImage = (img: string | undefined) => {
                        if (!img) return undefined;
                        return img.includes(',') ? img.split(',')[1] : img;
                    };

                    const result = await unifiedAI.models.generateVideo({
                        prompt: params.prompt || "",
                        startFrame: processImage(params.startFrame),
                        endFrame: processImage(params.endFrame),
                        characterReference: processImage(params.characterReference),
                        duration: params.duration,
                        aspectRatio: params.aspectRatio,
                        resolution: params.resolution as "720p" | "1080p" | undefined,
                        withAudio: params.withAudio,
                        modelOverride: modelId,
                    });

                    return NextResponse.json({
                        success: true,
                        type: "video",
                        data: result,
                    });
                } catch (error: unknown) {
                    const errorMessage = error instanceof Error ? error.message : "Video generation failed";
                    return NextResponse.json(
                        { error: errorMessage },
                        { status: 500 }
                    );
                }
            }

            default:
                return NextResponse.json(
                    { error: `Unsupported model type: ${modelType}` },
                    { status: 400 }
                );
        }
    } catch (error: unknown) {
        if (error instanceof z.ZodError) {
            return NextResponse.json(
                { error: "Invalid request", details: error.errors },
                { status: 400 }
            );
        }

        console.error("[Playground] Test error:", error);
        const errorMessage = error instanceof Error ? error.message : "Internal server error";
        return NextResponse.json(
            { error: errorMessage },
            { status: 500 }
        );
    }
}
