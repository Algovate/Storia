import { NextRequest } from "next/server";
import { SunoAdapter } from "@/lib/musicAdapters/sunoAdapter";
import { handleApiError, successResponse, badRequestResponse } from "@/lib/apiUtils";
import { z } from "zod";
import path from "path";
import fs from "fs";

// Validation schema
const generateMusicSchema = z.object({
    prompt: z.string().min(1, "Prompt is required"),
    type: z.enum(["bgm", "sfx"]).default("bgm"),
    duration: z.number().optional(), // Suno usually generates fixed length, but maybe useful for prompt tuning
    isInstrumental: z.boolean().default(true),
});

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const body = await request.json();
        const result = generateMusicSchema.safeParse(body);

        if (!result.success) {
            return badRequestResponse(result.error.message);
        }

        const { prompt, isInstrumental } = result.data;
        const apiKey = process.env.SUNO_API_KEY;

        if (!apiKey) {
            return badRequestResponse("Suno API key not configured");
        }

        const suno = new SunoAdapter(apiKey);

        // Call Suno API
        const generationResults = await suno.generate(prompt, isInstrumental);

        return successResponse({
            jobs: generationResults,
            message: "Music generation task submitted"
        });

    } catch (error) {
        return handleApiError(error, "generate music");
    }
}

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const searchParams = request.nextUrl.searchParams;
        const ids = searchParams.get('ids')?.split(',').filter(Boolean);

        if (!ids || ids.length === 0) {
            return badRequestResponse("No IDs provided");
        }

        const apiKey = process.env.SUNO_API_KEY;
        if (!apiKey) {
            return badRequestResponse("Suno API key not configured");
        }

        const suno = new SunoAdapter(apiKey);
        const status = await suno.getStatus(ids);

        // Check for completed items and download them
        const updatedStatus = await Promise.all(status.map(async (item) => {
            if (item.status === 'complete' && item.audio_url) {
                // Determine local path
                // We use the item.id as the trackId
                const filename = `${item.id}.mp3`;
                const publicDir = path.join(process.cwd(), 'public', 'music');

                if (!fs.existsSync(publicDir)) {
                    fs.mkdirSync(publicDir, { recursive: true });
                }

                const localPath = path.join(publicDir, filename);

                // Only download if not exists (or overwrite? usually immutable by ID)
                if (!fs.existsSync(localPath)) {
                    try {
                        await suno.downloadAudio(item.audio_url, localPath);
                        console.log(`[Music] Downloaded ${item.id} to ${localPath}`);
                    } catch (e) {
                        console.error(`[Music] Failed to download ${item.id}`, e);
                    }
                }

                return {
                    ...item,
                    local_path: `/music/${filename}`
                };
            }
            return item;
        }));

        return successResponse({
            status: updatedStatus
        });

    } catch (error) {
        return handleApiError(error, "check music status");
    }
}
