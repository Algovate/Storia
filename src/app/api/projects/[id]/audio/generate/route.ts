import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getProjectId, handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/apiUtils";
import { validateSpeakableText } from "@/lib/ttsUtils";
import { type TTSEngine } from "@/lib/ttsAdapters";
import { generatePanelSpeech } from "@/lib/audioGeneration";
import { z } from "zod";

const generateAudioSchema = z.object({
    panelId: z.string(),
    text: z.string().optional(), // If not provided, use panel dialogue
    voiceId: z.string().optional(), // If not provided, try character voice or default
});

// POST /api/projects/[id]/audio/generate
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const projectId = await getProjectId(params);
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
                project: {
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
            return badRequestResponse(validation.reason || "无法生成语音");
        }

        // Create Task Record (RUNNING)
        // Get TTS engine from project settings
        const ttsEngine: TTSEngine = (panel.project.ttsModel as TTSEngine) || "volcengine";

        const task = await prisma.asyncTask.create({
            data: {
                projectId,
                panelId: panelId,
                type: 'AUDIO_GENERATION',
                externalId: `audio - ${Date.now()} `,
                model: ttsEngine === "volcengine" ? "volcengine-tts" : "gemini-tts",
                status: 'RUNNING', // Start as running
                metadata: JSON.stringify({
                    text: textToSpeak?.substring(0, 100),
                    voiceId: voiceId || null,
                    isNarration,
                    ttsEngine
                }),
            },
        });

        const speechResult = await generatePanelSpeech(panel, {
            text,
            voiceId,
            ttsEngineOverride: ttsEngine
        });

        // Update task to SUCCEEDED
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: 'SUCCEEDED',
                resultUrl: speechResult.audioUrl,
                progress: 100
            }
        });

        return successResponse({
            audioUrl: speechResult.audioUrl,
            message: "Audio generated successfully"
        });

    } catch (error) {
        return handleApiError(error, "generate audio");
    }
}
