import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { generateSpeechWithDuration } from "@/lib/audio";
import { getProjectId, handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/apiUtils";
import { validateSpeakableText } from "@/lib/ttsUtils";
import { VoiceConfig } from "@/types/project";
import { transformCharacter } from "@/lib/characterUtils";
import {
    parseSoundDesignSpec,
    determineVoiceConfig,
    findCharacterFromDialogue
} from "@/lib/soundDesign";
import { recommendNarrationVoiceConfig } from "@/lib/narrationRecommendation";
import { getTTSAdapter, type TTSEngine, VOLCENGINE_VOICES, DEFAULT_VOLCENGINE_VOICE } from "@/lib/ttsAdapters";
import { isValidVoiceId } from "@/lib/voiceUtils";
import { z } from "zod";
import path from "path";
import fs from "fs";

const generateAudioSchema = z.object({
    panelId: z.string(),
    text: z.string().optional(), // If not provided, use panel dialogue
    voiceId: z.string().optional(), // If not provided, try character voice or default
});

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Find character for panel based on sound design spec or dialogue text
 */
function findCharacterForPanel(
    soundDesignSpec: ReturnType<typeof parseSoundDesignSpec>,
    textToSpeak: string | null,
    characters: Parameters<typeof findCharacterFromDialogue>[1]
): ReturnType<typeof transformCharacter> | null {
    // Try from sound design spec first
    if (soundDesignSpec?.voiceLine?.characterId) {
        const prismaCharacter = characters.find(
            c => c.id === soundDesignSpec.voiceLine!.characterId
        );
        if (prismaCharacter) {
            return transformCharacter(prismaCharacter);
        }
    }

    // Try to detect from dialogue
    if (textToSpeak) {
        const prismaCharacter = findCharacterFromDialogue(textToSpeak, characters);
        if (prismaCharacter) {
            return transformCharacter(prismaCharacter);
        }
    }

    return null;
}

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

        // Determine if this is narration or dialogue
        const isNarration = !panel.dialogue && !!panel.narration;
        const textToSpeak = text || panel.dialogue || panel.narration;

        console.log("Audio Generate Request:", {
            panelId,
            textParam: text,
            panelDialogue: panel.dialogue,
            panelNarration: panel.narration,
            textToSpeak,
            isNarration,
            selectedVoiceId: voiceId,
            panelEmotion: panel.emotion,
            soundDesignSpec: panel.soundDesignSpec
        });

        // Validate text is speakable
        const validation = validateSpeakableText(textToSpeak);
        if (!validation.isValid) {
            return badRequestResponse(validation.reason || "无法生成语音");
        }

        // Strip character name from text if present (e.g. "Driver: Hello" -> "Hello")
        // Matches "Name: " or "Name：" at start of string
        const cleanTextToSpeak = textToSpeak?.replace(/^[^:：]+[:：]\\s*/, "") || textToSpeak;

        // Parse sound design spec
        const soundDesignSpec = parseSoundDesignSpec(panel.soundDesignSpec);

        // Determine voice configuration based on narration or dialogue
        let selectedVoiceConfig: VoiceConfig;
        let emotion: string | null;

        // Access project with type assertion for narratorVoiceConfig (field added after schema update)
        const projectWithNarrator = panel.project as typeof panel.project & { narratorVoiceConfig?: string | null };

        if (isNarration) {
            // Narration: check project config first, then sound design, then auto-recommend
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
                // Priority 3: Auto-recommend based on project style
                const projectStyle = panel.project.comicMode || null;
                selectedVoiceConfig = recommendNarrationVoiceConfig(
                    projectStyle,
                    panel.project.comicMode || null,
                    undefined
                );
                emotion = null;
            }
        } else {
            // Dialogue: use character-based configuration
            const voiceConfigResult = determineVoiceConfig(
                soundDesignSpec,
                voiceId,
                panel.emotion,
                textToSpeak,
                panel.project.characters
            );
            selectedVoiceConfig = voiceConfigResult.voiceConfig;
            emotion = voiceConfigResult.emotion;
        }

        // Find the character for this panel (for richer voice traits)
        // Only needed for dialogue, not narration
        const character = !isNarration
            ? findCharacterForPanel(soundDesignSpec, textToSpeak, panel.project.characters)
            : null;

        // Get scene mood for contextual voice adjustment
        const sceneMood = panel.scene?.mood || null;

        const filename = `audio_${panelId}_${Date.now()}.mp3`;
        const outputDir = path.join("public", "audio", projectId);

        // Transform characters for multi-speaker support
        const transformedCharacters = panel.project.characters.map(transformCharacter);

        // Validate voice ID exists using centralized validator
        if (!isValidVoiceId(selectedVoiceConfig.voiceId)) {
            console.warn(`Invalid voice ID: ${selectedVoiceConfig.voiceId}, defaulting to Puck`);
            selectedVoiceConfig.voiceId = "Puck";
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
                    voiceId: selectedVoiceConfig.voiceId,
                    isNarration,
                    ttsEngine
                }),
            },
        });

        // Generate speech based on TTS engine
        let audioUrl: string;
        let audioDurationMs: number | undefined;

        if (ttsEngine === "volcengine") {
            // Use Volcengine TTS adapter
            const adapter = getTTSAdapter("volcengine");

            // Map Gemini voice ID to Volcengine voice ID if needed
            let volcVoiceId = selectedVoiceConfig.voiceId;
            if (!VOLCENGINE_VOICES.some(v => v.id === volcVoiceId)) {
                // Default to appropriate Volcengine voice
                volcVoiceId = isNarration ? "vc_narrator_male" : DEFAULT_VOLCENGINE_VOICE;
            }

            // Map speed from VoiceConfig
            let speed = 1.0;
            if (selectedVoiceConfig.speed === "fast") speed = 1.2;
            else if (selectedVoiceConfig.speed === "slow") speed = 0.8;

            const result = await adapter.generateSpeech({
                text: cleanTextToSpeak!, // Use clean text
                voiceId: volcVoiceId,
                emotion: emotion || undefined,
                speed,
            });
            audioDurationMs = result.duration;

            // Save audio file
            const fullOutputDir = path.join(process.cwd(), outputDir);
            if (!fs.existsSync(fullOutputDir)) {
                fs.mkdirSync(fullOutputDir, { recursive: true });
            }
            const fullPath = path.join(fullOutputDir, filename);
            fs.writeFileSync(fullPath, result.audioData);
            audioUrl = `/${outputDir.replace("public/", "")}/${filename}`;

            console.log(`[Volcengine TTS] Audio saved: ${audioUrl}`);
        } else {
            // Use existing Gemini TTS (default fallback)
            const result = await generateSpeechWithDuration(
                cleanTextToSpeak!, // Use clean text
                selectedVoiceConfig,
                filename,
                outputDir,
                emotion,
                undefined, // multiSpeakerConfig - can be enhanced later
                transformedCharacters,
                isNarration ? null : character, // No character for narration
                sceneMood, // Pass scene mood for contextual adjustment
                isNarration // Pass narration flag
            );
            audioUrl = result.audioUrl;
            audioDurationMs = result.durationMs;
        }

        const durationSec = audioDurationMs ? Math.max(0, audioDurationMs / 1000) : null;
        const paddedDuration = durationSec !== null ? Math.round((durationSec + 0.1) * 100) / 100 : null;

        // Update Panel
        await prisma.panel.update({
            where: { id: panelId },
            data: {
                audioUrl,
                narration: textToSpeak !== panel.dialogue ? textToSpeak : undefined,
                videoDuration: paddedDuration && (!panel.videoDuration || paddedDuration > panel.videoDuration)
                    ? paddedDuration
                    : undefined
            }
        });

        // Update task to SUCCEEDED
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: 'SUCCEEDED',
                resultUrl: audioUrl,
                progress: 100
            }
        });

        return successResponse({
            audioUrl,
            message: "Audio generated successfully"
        });

    } catch (error) {
        return handleApiError(error, "generate audio");
    }
}
