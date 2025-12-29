import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { generateSpeech } from "@/lib/audio";
import { VOICES } from "@/lib/voiceConstants";
import { getProjectId, handleApiError, successResponse, notFoundResponse } from "@/lib/apiUtils";
import { validateSpeakableText } from "@/lib/ttsUtils";
import { VoiceConfig } from "@/types/project";
import { transformCharacter } from "@/lib/characterUtils";
import {
    parseSoundDesignSpec,
    determineVoiceConfig,
    findCharacterFromDialogue
} from "@/lib/soundDesign";
import { recommendNarrationVoiceConfig } from "@/lib/narrationRecommendation";
import { z } from "zod";
import path from "path";

// =============================================================================
// Schema
// =============================================================================

const batchGenerateSchema = z.object({
    panelIds: z.array(z.string()).optional(), // If not provided, generate for all panels with dialogue/narration
    skipExisting: z.boolean().optional().default(true), // Skip panels that already have audio
});

// =============================================================================
// Types
// =============================================================================

interface BatchResult {
    panelId: string;
    panelOrder: number;
    success: boolean;
    audioUrl?: string;
    error?: string;
    skipped?: boolean;
}

// =============================================================================
// Helper Functions
// =============================================================================

function findCharacterForPanel(
    soundDesignSpec: ReturnType<typeof parseSoundDesignSpec>,
    textToSpeak: string | null,
    characters: Parameters<typeof findCharacterFromDialogue>[1]
): ReturnType<typeof transformCharacter> | null {
    if (soundDesignSpec?.voiceLine?.characterId) {
        const prismaCharacter = characters.find(
            c => c.id === soundDesignSpec.voiceLine!.characterId
        );
        if (prismaCharacter) {
            return transformCharacter(prismaCharacter);
        }
    }

    if (textToSpeak) {
        const prismaCharacter = findCharacterFromDialogue(textToSpeak, characters);
        if (prismaCharacter) {
            return transformCharacter(prismaCharacter);
        }
    }

    return null;
}

// =============================================================================
// POST /api/projects/[id]/audio/batch
// =============================================================================

/**
 * Batch generate audio for multiple panels
 * 
 * Request body:
 * - panelIds?: string[] - Specific panels to generate (defaults to all with dialogue/narration)
 * - skipExisting?: boolean - Skip panels that already have audio (default: true)
 * 
 * Response:
 * - results: Array<{ panelId, success, audioUrl?, error?, skipped? }>
 * - summary: { total, success, failed, skipped }
 */
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const projectId = await getProjectId(params);
        const body = await request.json();
        const { panelIds, skipExisting } = batchGenerateSchema.parse(body);

        // Fetch project with all panels and characters
        const project = await prisma.project.findUnique({
            where: { id: projectId },
            include: {
                panels: {
                    orderBy: { order: 'asc' },
                    include: {
                        scene: { select: { mood: true } }
                    }
                },
                characters: {
                    include: { referenceImage: true }
                }
            }
        });

        if (!project) {
            return notFoundResponse("Project");
        }

        // Filter panels to process
        let panelsToProcess = project.panels;

        // If specific panel IDs provided, filter to those
        if (panelIds && panelIds.length > 0) {
            panelsToProcess = panelsToProcess.filter(p => panelIds.includes(p.id));
        }

        // Filter to panels with speakable content
        panelsToProcess = panelsToProcess.filter(p => p.dialogue || p.narration);

        const results: BatchResult[] = [];
        const transformedCharacters = project.characters.map(transformCharacter);

        for (const panel of panelsToProcess) {
            // Skip if already has audio and skipExisting is true
            if (skipExisting && panel.audioUrl) {
                results.push({
                    panelId: panel.id,
                    panelOrder: panel.order,
                    success: true,
                    audioUrl: panel.audioUrl,
                    skipped: true
                });
                continue;
            }

            try {
                const isNarration = !panel.dialogue && !!panel.narration;
                const textToSpeak = panel.dialogue || panel.narration;

                // Validate text
                const validation = validateSpeakableText(textToSpeak);
                if (!validation.isValid) {
                    results.push({
                        panelId: panel.id,
                        panelOrder: panel.order,
                        success: false,
                        error: validation.reason || "Invalid text"
                    });
                    continue;
                }

                // Parse sound design spec
                const soundDesignSpec = parseSoundDesignSpec(panel.soundDesignSpec);

                // Determine voice configuration
                let selectedVoiceConfig: VoiceConfig;
                let emotion: string | null;

                if (isNarration) {
                    if (soundDesignSpec?.narration?.voiceConfig) {
                        selectedVoiceConfig = soundDesignSpec.narration.voiceConfig;
                        emotion = soundDesignSpec.narration.emotionOverride || null;
                    } else {
                        selectedVoiceConfig = recommendNarrationVoiceConfig(
                            project.comicMode || null,
                            project.comicMode || null,
                            undefined
                        );
                        emotion = null;
                    }
                } else {
                    const voiceConfigResult = determineVoiceConfig(
                        soundDesignSpec,
                        undefined,
                        panel.emotion,
                        textToSpeak,
                        project.characters
                    );
                    selectedVoiceConfig = voiceConfigResult.voiceConfig;
                    emotion = voiceConfigResult.emotion;
                }

                // Find character for dialogue
                const character = !isNarration
                    ? findCharacterForPanel(soundDesignSpec, textToSpeak, project.characters)
                    : null;

                // Validate voice ID
                if (!VOICES.some(v => v.id === selectedVoiceConfig.voiceId)) {
                    selectedVoiceConfig.voiceId = "Puck";
                }

                const filename = `audio_${panel.id}_${Date.now()}.mp3`;
                const outputDir = path.join("public", "audio", projectId);
                const sceneMood = panel.scene?.mood || null;

                // Generate speech
                const audioUrl = await generateSpeech(
                    textToSpeak!,
                    selectedVoiceConfig,
                    filename,
                    outputDir,
                    emotion,
                    undefined,
                    transformedCharacters,
                    isNarration ? null : character,
                    sceneMood,
                    isNarration
                );

                // Update panel
                await prisma.panel.update({
                    where: { id: panel.id },
                    data: { audioUrl }
                });

                results.push({
                    panelId: panel.id,
                    panelOrder: panel.order,
                    success: true,
                    audioUrl
                });

            } catch (error) {
                console.error(`[BatchAudio] Error for panel ${panel.id}:`, error);
                results.push({
                    panelId: panel.id,
                    panelOrder: panel.order,
                    success: false,
                    error: error instanceof Error ? error.message : 'Unknown error'
                });
            }
        }

        // Summary
        const successCount = results.filter(r => r.success && !r.skipped).length;
        const failCount = results.filter(r => !r.success).length;
        const skippedCount = results.filter(r => r.skipped).length;

        return successResponse({
            results,
            summary: {
                total: results.length,
                success: successCount,
                failed: failCount,
                skipped: skippedCount
            },
            message: `Generated audio for ${successCount} panels (${skippedCount} skipped, ${failCount} failed)`
        });

    } catch (error) {
        return handleApiError(error, "batch generate audio");
    }
}
