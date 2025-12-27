import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { generateSpeech } from "@/lib/audio";
import { VOICES } from "@/lib/voiceConstants";
import { getProjectId, handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/apiUtils";
import { validateSpeakableText } from "@/lib/ttsUtils";
import { VoiceConfig } from "@/types/project";
import { transformCharacter } from "@/lib/characterUtils";
import { parseSoundDesignSpec, getEffectiveVoiceConfig } from "@/lib/soundDesign";
import { recommendVoiceParameters } from "@/lib/voiceParameterRecommendation";
import { z } from "zod";
import path from "path";
import type { Prisma } from "@prisma/client";

// Type for character with referenceImage (as returned from Prisma query)
type CharacterWithReferenceImage = Prisma.CharacterGetPayload<{
    include: { referenceImage: true }
}>;

const generateAudioSchema = z.object({
    panelId: z.string(),
    text: z.string().optional(), // If not provided, use panel dialogue
    voiceId: z.string().optional(), // If not provided, try character voice or default
});

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Find character from dialogue text by speaker name
 */
function findCharacterFromDialogue(
    text: string,
    characters: CharacterWithReferenceImage[]
): CharacterWithReferenceImage | null {
    const match = text.match(/^([^:：]+)[:：]/);
    if (!match) return null;
    
    const speakerName = match[1].trim();
    return characters.find(c => c.name === speakerName) || null;
}

/**
 * Determine voice configuration and emotion for audio generation
 * Priority: soundDesignSpec.voiceLine > provided voiceId > character detection > default
 */
function determineVoiceConfig(
    soundDesignSpec: ReturnType<typeof parseSoundDesignSpec>,
    providedVoiceId: string | undefined,
    panelEmotion: string | null,
    textToSpeak: string | null,
    characters: CharacterWithReferenceImage[]
): { voiceConfig: VoiceConfig; emotion: string | null } {
    // Priority 1: Use voice config from sound design spec
    if (soundDesignSpec?.voiceLine?.voiceConfig) {
        return {
            voiceConfig: soundDesignSpec.voiceLine.voiceConfig,
            emotion: soundDesignSpec.voiceLine.emotionOverride || panelEmotion,
        };
    }

    // Priority 2: Use provided voiceId
    if (providedVoiceId) {
        // Try to find character for intelligent parameter recommendation
        let character = null;
        if (soundDesignSpec?.voiceLine?.characterId) {
            character = characters.find(c => c.id === soundDesignSpec.voiceLine!.characterId);
        }
        if (!character && textToSpeak) {
            character = findCharacterFromDialogue(textToSpeak, characters);
        }
        
        const baseConfig: VoiceConfig = { voiceId: providedVoiceId };
        
        // If character found, use intelligent recommendation for missing parameters
        if (character) {
            const transformedCharacter = transformCharacter(character);
            const sceneMood = soundDesignSpec?.bgm?.mood || null;
            return {
                voiceConfig: recommendVoiceParameters(transformedCharacter, baseConfig, sceneMood),
                emotion: panelEmotion,
            };
        }
        
        // If no character found, use provided voiceId as-is
        return {
            voiceConfig: baseConfig,
            emotion: panelEmotion,
        };
    }

    // Priority 3: Try to detect character from soundDesignSpec or dialogue
    let character = null;
    
    if (soundDesignSpec?.voiceLine?.characterId) {
        character = characters.find(c => c.id === soundDesignSpec.voiceLine!.characterId);
    }
    
    if (!character && textToSpeak) {
        character = findCharacterFromDialogue(textToSpeak, characters);
    }

    if (character) {
        // Character already includes referenceImage from the query
        const transformedCharacter = transformCharacter(character);
        return {
            voiceConfig: getEffectiveVoiceConfig(transformedCharacter, soundDesignSpec),
            emotion: soundDesignSpec?.voiceLine?.emotionOverride || panelEmotion,
        };
    }

    // Priority 4: Fallback to default
    return {
        voiceConfig: { voiceId: "Puck" },
        emotion: panelEmotion,
    };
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

        const textToSpeak = text || panel.dialogue || panel.narration;

        console.log("Audio Generate Request:", {
            panelId,
            textParam: text,
            panelDialogue: panel.dialogue,
            panelNarration: panel.narration,
            textToSpeak,
            selectedVoiceId: voiceId,
            panelEmotion: panel.emotion,
            soundDesignSpec: panel.soundDesignSpec
        });

        // Validate text is speakable
        const validation = validateSpeakableText(textToSpeak);
        if (!validation.isValid) {
            return badRequestResponse(validation.reason || "无法生成语音");
        }

        // Parse sound design spec and determine voice configuration
        const soundDesignSpec = parseSoundDesignSpec(panel.soundDesignSpec);
        const { voiceConfig: selectedVoiceConfig, emotion } = determineVoiceConfig(
            soundDesignSpec,
            voiceId,
            panel.emotion,
            textToSpeak,
            panel.project.characters
        );

        // Find the character for this panel (for richer voice traits)
        let character: ReturnType<typeof transformCharacter> | null = null;
        if (soundDesignSpec?.voiceLine?.characterId) {
            const prismaCharacter = panel.project.characters.find(
                c => c.id === soundDesignSpec.voiceLine!.characterId
            );
            if (prismaCharacter) {
                character = transformCharacter(prismaCharacter);
            }
        } else if (textToSpeak) {
            // Try to detect character from dialogue
            const prismaCharacter = findCharacterFromDialogue(textToSpeak, panel.project.characters);
            if (prismaCharacter) {
                character = transformCharacter(prismaCharacter);
            }
        }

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

        // Generate speech with full configuration including character traits and scene mood
        const audioUrl = await generateSpeech(
            textToSpeak!,
            selectedVoiceConfig,
            filename,
            outputDir,
            emotion,
            undefined, // multiSpeakerConfig - can be enhanced later
            transformedCharacters,
            character, // Pass character for richer voice traits
            sceneMood // Pass scene mood for contextual adjustment
        );

        // Update Panel
        await prisma.panel.update({
            where: { id: panelId },
            data: {
                audioUrl,
                narration: textToSpeak !== panel.dialogue ? textToSpeak : undefined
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
