import path from "path";
import fs from "fs";
import type { Prisma } from "@prisma/client";
import prisma from "@/lib/db";
import { generateSpeechWithDuration } from "@/lib/audio";
import { validateSpeakableText, sanitizeTextForTTS } from "@/lib/ttsUtils";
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

type PanelWithProject = Prisma.PanelGetPayload<{
    include: {
        scene: { select: { mood: true } };
        project: {
            include: {
                characters: { include: { referenceImage: true } };
            };
        };
    };
}>;

export interface GenerateSpeechOptions {
    text?: string;
    voiceId?: string;
    ttsEngineOverride?: TTSEngine;
}

export interface GenerateSpeechResult {
    audioUrl: string;
    durationMs?: number;
    paddedDuration: number | null;
    textToSpeak: string | null;
    isNarration: boolean;
    voiceId?: string;
}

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

/**
 * Check if text contains dialogue format (e.g., "角色名: 对白内容")
 */
function hasDialogueFormat(text: string | null): boolean {
    if (!text) return false;
    // Match patterns like "角色名:" or "Character Name:"
    return /^[^:：]{1,20}[:：]/.test(text.trim());
}

/**
 * Determine if the text should be treated as narration or character dialogue
 * Priority: explicit dialogue field > dialogue format detection > fallback to narration
 */
function determineIsNarration(
    dialogue: string | null,
    narration: string | null,
    textToSpeak: string | null,
    characters: Parameters<typeof findCharacterFromDialogue>[1]
): boolean {
    // If there's explicit dialogue, it's not narration
    if (dialogue) return false;

    // If no narration text, can't be narration
    if (!narration) return false;

    // Check if the text has dialogue format (e.g., "角色名: 对白")
    if (hasDialogueFormat(textToSpeak)) return false;

    // Check if we can detect a character from the text
    const detectedCharacter = textToSpeak ? findCharacterFromDialogue(textToSpeak, characters) : null;
    if (detectedCharacter) return false;

    // Default to narration if none of the above conditions match
    return true;
}

export async function generatePanelSpeech(
    panel: PanelWithProject,
    options: GenerateSpeechOptions
): Promise<GenerateSpeechResult> {
    const textToSpeak = options.text || panel.dialogue || panel.narration;
    const isNarration = determineIsNarration(
        panel.dialogue,
        panel.narration,
        textToSpeak,
        panel.project.characters
    );

    const validation = validateSpeakableText(textToSpeak);
    if (!validation.isValid) {
        throw new Error(validation.reason || "Invalid text");
    }

    const cleanTextToSpeak = sanitizeTextForTTS(textToSpeak!);

    const soundDesignSpec = parseSoundDesignSpec(panel.soundDesignSpec);

    let selectedVoiceConfig: VoiceConfig;
    let emotion: string | null;

    const projectWithNarrator = panel.project as typeof panel.project & { narratorVoiceConfig?: string | null };

    if (isNarration) {
        let projectNarratorConfig: VoiceConfig | null = null;
        if (projectWithNarrator.narratorVoiceConfig) {
            try {
                projectNarratorConfig = JSON.parse(projectWithNarrator.narratorVoiceConfig);
            } catch {
                console.warn("Failed to parse project narratorVoiceConfig");
            }
        }

        if (projectNarratorConfig) {
            selectedVoiceConfig = projectNarratorConfig;
            emotion = null;
        } else if (soundDesignSpec?.narration?.voiceConfig) {
            selectedVoiceConfig = soundDesignSpec.narration.voiceConfig;
            emotion = soundDesignSpec.narration.emotionOverride || null;
        } else {
            const styleDetail = panel.project.styleDetail || null;
            const stylePreset = panel.project.stylePreset || null;
            selectedVoiceConfig = recommendNarrationVoiceConfig(
                styleDetail,
                stylePreset,
                undefined
            );
            emotion = null;
        }
    } else {
        const voiceConfigResult = determineVoiceConfig(
            soundDesignSpec,
            options.voiceId,
            panel.emotion,
            textToSpeak,
            panel.project.characters
        );
        selectedVoiceConfig = voiceConfigResult.voiceConfig;
        emotion = voiceConfigResult.emotion;
    }

    const character = !isNarration
        ? findCharacterForPanel(soundDesignSpec, textToSpeak, panel.project.characters)
        : null;

    const sceneMood = panel.scene?.mood || null;

    const filename = `audio_${panel.id}_${Date.now()}.mp3`;
    const outputDir = path.join("public", "audio", panel.projectId);
    const transformedCharacters = panel.project.characters.map(transformCharacter);

    if (!isValidVoiceId(selectedVoiceConfig.voiceId)) {
        console.warn(`Invalid voice ID: ${selectedVoiceConfig.voiceId}, defaulting to Puck`);
        selectedVoiceConfig.voiceId = "Puck";
    }

    const ttsEngine: TTSEngine = options.ttsEngineOverride
        || (panel.project.ttsModel as TTSEngine)
        || "volcengine";

    let audioUrl: string;
    let audioDurationMs: number | undefined;

    if (ttsEngine === "volcengine") {
        const adapter = getTTSAdapter("volcengine");

        let volcVoiceId = selectedVoiceConfig.voiceId;
        if (!VOLCENGINE_VOICES.some(v => v.id === volcVoiceId)) {
            volcVoiceId = isNarration ? "vc_narrator_male" : DEFAULT_VOLCENGINE_VOICE;
        }

        let speed = 1.0;
        if (selectedVoiceConfig.speed === "fast") speed = 1.2;
        else if (selectedVoiceConfig.speed === "slow") speed = 0.8;

        const result = await adapter.generateSpeech({
            text: cleanTextToSpeak!,
            voiceId: volcVoiceId,
            emotion: emotion || undefined,
            speed,
        });
        audioDurationMs = result.duration;

        const fullOutputDir = path.join(process.cwd(), outputDir);
        if (!fs.existsSync(fullOutputDir)) {
            fs.mkdirSync(fullOutputDir, { recursive: true });
        }
        const fullPath = path.join(fullOutputDir, filename);
        fs.writeFileSync(fullPath, result.audioData);
        audioUrl = `/${outputDir.replace("public/", "")}/${filename}`;
    } else {
        const result = await generateSpeechWithDuration(
            cleanTextToSpeak!,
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

    await prisma.panel.update({
        where: { id: panel.id },
        data: {
            audioUrl,
            narration: textToSpeak !== panel.dialogue ? textToSpeak : undefined,
            videoDuration: paddedDuration && (!panel.videoDuration || paddedDuration > panel.videoDuration)
                ? paddedDuration
                : undefined
        }
    });

    return {
        audioUrl,
        durationMs: audioDurationMs,
        paddedDuration,
        textToSpeak,
        isNarration,
        voiceId: selectedVoiceConfig.voiceId
    };
}
