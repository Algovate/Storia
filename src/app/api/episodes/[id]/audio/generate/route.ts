import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getEpisodeId, handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/apiUtils";
import { validateSpeakableText } from "@/lib/ttsUtils";
import { type TTSEngine } from "@/lib/ttsAdapters";
import { generatePanelSpeech } from "@/lib/audioGeneration";
import { z } from "zod";

const generateAudioSchema = z.object({
    panelId: z.string(),
    text: z.string().optional(), // If not provided, use panel dialogue
    voiceId: z.string().optional(), // If not provided, try character voice or default
});

// POST /api/episodes/[id]/audio/generate
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);
        const body = await request.json();
        const { panelId, text, voiceId } = generateAudioSchema.parse(body);

        // Fetch panel to get dialogue, character info, and scene mood
        const panel = await prisma.panel.findUnique({
            where: { id: panelId },
            include: {
                scene: {
                    select: {
                        mood: true
                    }
                },
                episode: {
                    include: {
                        characters: {
                            include: {
                                referenceImage: true
                            }
                        }
                    }
                }
            }
        });

        if (!panel) {
            return notFoundResponse("Panel");
        }

        const isNarration = !panel.dialogue && !!panel.narration;
        const textToSpeak = text || panel.dialogue || panel.narration;

        const validation = validateSpeakableText(textToSpeak);
        if (!validation.isValid) {
            // Return skipped response instead of error for better UX
            return successResponse({
                skipped: true,
                reason: validation.reason || "无法生成语音",
                message: validation.reason || "该分镜没有可生成语音的内容"
            });
        }

        // Create Task Record (PENDING)
        // Get TTS engine from episode settings
        const ttsEngine: TTSEngine = (panel.episode.ttsModel as TTSEngine) || "volcengine";

        const task = await prisma.asyncTask.create({
            data: {
                episodeId,
                panelId: panelId,
                type: 'AUDIO_GENERATION',
                externalId: `audio-${Date.now()}`,
                model: ttsEngine === "volcengine" ? "volcengine-tts" : "gemini-tts",
                status: 'PENDING', // Start as PENDING for async processing
                metadata: JSON.stringify({
                    text: textToSpeak?.substring(0, 100),
                    voiceId: voiceId || null,
                    isNarration,
                    ttsEngine,
                    // Note: We don't store batchId for single tasks
                }),
            },
        });

        // Return taskId immediately
        return successResponse({
            taskId: task.id,
            status: 'PENDING',
            message: "Audio generation task submitted"
        });

    } catch (error) {
        return handleApiError(error, "generate audio");
    }
}
