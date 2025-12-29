import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { generateSpeechWithDuration } from "@/lib/audio";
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
import { generateFromSoundDesignSpec } from "@/lib/sunoSoundDesignGenerator";
import { getTTSAdapter, type TTSEngine, VOLCENGINE_VOICES, DEFAULT_VOLCENGINE_VOICE } from "@/lib/ttsAdapters";

import { z } from "zod";
import path from "path";
import fs from "fs";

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
    audioUrl?: string; // For speech
    sfxCount?: number;
    bgmCount?: number;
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

        const apiKey = process.env.SUNO_API_KEY; // Optional, strict check inside logic if needed

        // Fetch project with all panels and characters
        const project = await prisma.project.findUnique({
            where: { id: projectId },
            include: {
                panels: {
                    orderBy: { order: 'asc' },
                    include: {
                        scene: true // Fetch full scene to satisfy generateFromSoundDesignSpec types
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

        // Note: We process panels even if they don't have dialogue, 
        // to handle SFX/BGM only cases if requested via specific panelIds.
        // However, the original logic filtered by dialogue. 
        // We will keep the filter lenient if specific IDs are requested, 
        // but if generating ALL, maybe we should be careful. 
        // Actually, the UI usually selects specific panels or "all".
        // Let's iterate all elected panels.

        const results: BatchResult[] = [];
        const transformedCharacters = project.characters.map(transformCharacter);

        // Determine TTS Engine based on project settings
        const ttsEngine: TTSEngine = (project.ttsModel as TTSEngine) || "volcengine";

        for (const panel of panelsToProcess) {
            // SPEECH GENERATION
            // -----------------------------------------------------------------
            let audioUrl: string | undefined = panel.audioUrl || undefined;
            let speechSuccess = true;
            let speechError: string | undefined;

            const hasSpeechContent = !!(panel.dialogue || panel.narration);

            if (hasSpeechContent && (!skipExisting || !panel.audioUrl)) {
                try {
                    const isNarration = !panel.dialogue && !!panel.narration;
                    const textToSpeak = panel.dialogue || panel.narration;

                    // Validate text
                    const validation = validateSpeakableText(textToSpeak);
                    if (!validation.isValid) {
                        speechSuccess = false;
                        speechError = validation.reason || "Invalid text";
                    } else {
                        // Parse sound design spec
                        const soundDesignSpec = parseSoundDesignSpec(panel.soundDesignSpec);

                        // Determine voice configuration
                        let selectedVoiceConfig: VoiceConfig;
                        let emotion: string | null;

                        // Access project with type assertion for narratorVoiceConfig
                        const projectWithNarrator = project as typeof project & { narratorVoiceConfig?: string | null };

                        if (isNarration) {
                            // Parse project-level narrator voice config
                            let projectNarratorConfig: VoiceConfig | null = null;
                            if (projectWithNarrator.narratorVoiceConfig) {
                                try {
                                    projectNarratorConfig = JSON.parse(projectWithNarrator.narratorVoiceConfig);
                                } catch {
                                    console.warn("Failed to parse project narratorVoiceConfig");
                                }
                            }

                            if (projectNarratorConfig) {
                                // Priority 1: Use project-level narrator config
                                selectedVoiceConfig = projectNarratorConfig;
                                emotion = null;
                            } else if (soundDesignSpec?.narration?.voiceConfig) {
                                // Priority 2: Use panel-level sound design spec
                                selectedVoiceConfig = soundDesignSpec.narration.voiceConfig;
                                emotion = soundDesignSpec.narration.emotionOverride || null;
                            } else {
                                // Priority 3: Auto-recommend
                                selectedVoiceConfig = recommendNarrationVoiceConfig(
                                    project.comicMode || null,
                                    project.comicMode || null,
                                    undefined
                                );
                                emotion = null;
                            }
                        } else {
                            // Find character first to see if we have an override in the Character DB
                            const characterId = soundDesignSpec?.voiceLine?.characterId;
                            const dbCharacter = characterId
                                ? project.characters.find(c => c.id === characterId)
                                : findCharacterFromDialogue(textToSpeak!, project.characters);

                            if (dbCharacter && dbCharacter.voiceConfig) {
                                // Priority: Use the character's current live voice config
                                selectedVoiceConfig = dbCharacter.voiceConfig as unknown as VoiceConfig;
                                // Use emotion from spec or previous logic
                                emotion = soundDesignSpec?.voiceLine?.emotionOverride || panel.emotion || null;
                            } else {
                                // Fallback to standard determination logic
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
                        }

                        // Find resolved character object for speech generation context
                        const character = !isNarration
                            ? findCharacterForPanel(soundDesignSpec, textToSpeak, project.characters)
                            : null;

                        // Validate voice ID fallback logic depends on engine
                        if (ttsEngine === "gemini") {
                            if (!VOICES.some(v => v.id === selectedVoiceConfig.voiceId)) {
                                selectedVoiceConfig.voiceId = "Puck"; // Default fallback for Gemini
                            }
                        }

                        const filename = `audio_${panel.id}_${Date.now()}.mp3`;
                        const outputDir = path.join("public", "audio", projectId);
                        const sceneMood = panel.scene?.mood || null;

                        let audioDurationMs: number | undefined;

                        if (ttsEngine === "volcengine") {
                            // Volcengine Generation
                            const adapter = getTTSAdapter("volcengine");

                            // Map Gemini voice ID to Volcengine voice ID if necessary
                            let volcVoiceId = selectedVoiceConfig.voiceId;
                            if (!VOLCENGINE_VOICES.some(v => v.id === volcVoiceId)) {
                                volcVoiceId = isNarration ? "vc_narrator_male" : DEFAULT_VOLCENGINE_VOICE;
                            }

                            // Map speed
                            let speed = 1.0;
                            if (selectedVoiceConfig.speed === "fast") speed = 1.2;
                            else if (selectedVoiceConfig.speed === "slow") speed = 0.8;

                            const result = await adapter.generateSpeech({
                                text: textToSpeak!,
                                voiceId: volcVoiceId,
                                emotion: emotion || undefined,
                                speed,
                            });
                            audioDurationMs = result.duration;

                            // Save audio file manually for Volcengine (Adapter returns buffer)
                            const fullOutputDir = path.join(process.cwd(), outputDir);
                            if (!fs.existsSync(fullOutputDir)) {
                                fs.mkdirSync(fullOutputDir, { recursive: true });
                            }
                            const fullPath = path.join(fullOutputDir, filename);
                            fs.writeFileSync(fullPath, result.audioData);
                            audioUrl = `/${outputDir.replace("public/", "")}/${filename}`;

                        } else {
                            // Gemini Generation (Default / Legacy)
                            const result = await generateSpeechWithDuration(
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
                            audioUrl = result.audioUrl;
                            audioDurationMs = result.durationMs;
                        }

                        const durationSec = audioDurationMs ? Math.max(0, audioDurationMs / 1000) : null;
                        const paddedDuration = durationSec !== null ? Math.round((durationSec + 0.1) * 100) / 100 : null;

                        // Update panel
                        await prisma.panel.update({
                            where: { id: panel.id },
                            data: {
                                audioUrl,
                                videoDuration: paddedDuration && (!panel.videoDuration || paddedDuration > panel.videoDuration)
                                    ? paddedDuration
                                    : undefined
                            }
                        });
                    }
                } catch (error) {
                    console.error(`[BatchAudio] Speech error for panel ${panel.id}:`, error);
                    speechSuccess = false;
                    speechError = error instanceof Error ? error.message : 'Unknown speech error';
                }
            }

            // SFX & BGM GENERATION
            // -----------------------------------------------------------------
            let sfxCount = 0;
            let bgmCount = 0;

            if (apiKey) {
                try {
                    // Construct the object expected by generateFromSoundDesignSpec
                    // It needs Panel & { scene?: Scene | null; project: Project }
                    // We already queried project with panels, so we need to pass the project *to* the panel
                    // Be careful with circular references if we just assign it, but for the function usage it's fine
                    const panelWithProject = {
                        ...panel,
                        project: project
                    };

                    const sfxResult = await generateFromSoundDesignSpec(
                        panelWithProject,
                        panel.soundDesignSpec,
                        apiKey
                    );

                    sfxCount = sfxResult.sfxCount;
                    bgmCount = sfxResult.bgmCount;

                } catch (error) {
                    console.error(`[BatchAudio] SFX/BGM error for panel ${panel.id}:`, error);
                    // We don't necessarily fail the whole batch if SFX fails, but maybe log it?
                }
            }

            // COMPILE RESULT
            // -----------------------------------------------------------------
            if (!hasSpeechContent && sfxCount === 0 && bgmCount === 0) {
                // Nothing happened for this panel
                results.push({
                    panelId: panel.id,
                    panelOrder: panel.order,
                    success: true,
                    skipped: true
                });
            } else {
                const overallSuccess = speechSuccess; // Primarily track speech success for now
                results.push({
                    panelId: panel.id,
                    panelOrder: panel.order,
                    success: overallSuccess,
                    audioUrl,
                    sfxCount,
                    bgmCount,
                    error: speechError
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
            message: `Processed ${results.length} panels: generated speech for ${successCount}, created ${results.reduce((acc, r) => acc + (r.sfxCount || 0), 0)} SFX tasks, ${results.reduce((acc, r) => acc + (r.bgmCount || 0), 0)} BGM tasks.`
        });

    } catch (error) {
        return handleApiError(error, "batch generate audio");
    }
}
