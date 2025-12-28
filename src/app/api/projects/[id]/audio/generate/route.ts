import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { generateSpeech } from "@/lib/audio";
import { VOICES } from "@/lib/voiceConstants";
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
import { z } from "zod";
import path from "path";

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

        // Parse sound design spec
        const soundDesignSpec = parseSoundDesignSpec(panel.soundDesignSpec);

        // Determine voice configuration based on narration or dialogue
        let selectedVoiceConfig: VoiceConfig;
        let emotion: string | null;

        if (isNarration) {
            // Narration: use narration-specific configuration
            if (soundDesignSpec?.narration?.voiceConfig) {
                selectedVoiceConfig = soundDesignSpec.narration.voiceConfig;
                emotion = soundDesignSpec.narration.emotionOverride || null;
            } else {
                // Recommend narration voice config
                const projectStyle = panel.project.comicMode || null;
                selectedVoiceConfig = recommendNarrationVoiceConfig(
                    projectStyle,
                    panel.project.comicMode || null,
                    undefined // narrationStyle - can be enhanced later
                );
                emotion = null; // Narration typically has no emotion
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

        // Validate voice ID exists
        if (!VOICES.some(v => v.id === selectedVoiceConfig.voiceId)) {
            selectedVoiceConfig.voiceId = "Puck";
        }

        // Create Task Record (RUNNING)
        const task = await prisma.asyncTask.create({
            data: {
                projectId,
                panelId: panelId,
                type: 'AUDIO_GENERATION',
                externalId: `audio-${Date.now()}`,
                model: 'gemini-tts',
                status: 'RUNNING', // Start as running
                metadata: JSON.stringify({
                    text: textToSpeak?.substring(0, 100),
                    voiceId: selectedVoiceConfig.voiceId,
                    isNarration
                }),
            },
        });

        // Generate speech with full configuration
        // For narration, pass isNarration flag; for dialogue, pass character
        const audioUrl = await generateSpeech(
            textToSpeak!,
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

        // Update Panel
        await prisma.panel.update({
            where: { id: panelId },
            data: {
                audioUrl,
                narration: textToSpeak !== panel.dialogue ? textToSpeak : undefined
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
