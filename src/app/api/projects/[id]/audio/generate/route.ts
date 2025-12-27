import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { generateSpeech, VOICES } from "@/lib/audio";
import { getProjectId, handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/apiUtils";
import { validateSpeakableText } from "@/lib/ttsUtils";
import { VoiceConfig } from "@/types/project";
import { parseVoiceConfig } from "@/lib/characterUtils";
import { z } from "zod";
import path from "path";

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

        // Fetch panel to get dialogue and character info
        const panel = await prisma.panel.findUnique({
            where: { id: panelId },
            include: {
                project: {
                    include: {
                        characters: true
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
            selectedVoiceId: voiceId
        });

        // Validate text is speakable
        const validation = validateSpeakableText(textToSpeak);
        if (!validation.isValid) {
            return badRequestResponse(validation.reason || "无法生成语音");
        }

        // Determine voice: Use provided -> Character's voice -> Default
        let selectedVoiceId = voiceId;
        let selectedVoiceConfig: VoiceConfig | null = null;

        if (!selectedVoiceId) {
            // Try to detect character from speaker name
            // Dialogue format usually: "Name: Content" or just "Content"
            const match = textToSpeak!.match(/^([^:：]+)[:：]/);
            if (match) {
                const speakerName = match[1].trim();
                const character = panel.project.characters.find(c => c.name === speakerName);
                if (character) {
                    // Use voiceConfig if available, otherwise fall back to voiceId
                    selectedVoiceConfig = parseVoiceConfig(character.voiceConfig, character.voiceId);
                    if (selectedVoiceConfig?.voiceId) {
                        selectedVoiceId = selectedVoiceConfig.voiceId;
                    } else if (character.voiceId) {
                        selectedVoiceId = character.voiceId;
                    }
                }
            }
        }

        // Fallback to default if still no voice selected
        if (!selectedVoiceId) {
            selectedVoiceId = "Puck";
            selectedVoiceConfig = { voiceId: "Puck" };
        } else if (!selectedVoiceConfig) {
            selectedVoiceConfig = { voiceId: selectedVoiceId };
        }

        // Validate voice ID exists
        if (!VOICES.some(v => v.id === selectedVoiceId)) {
            selectedVoiceId = "Puck";
            selectedVoiceConfig = { voiceId: "Puck" };
        }

        // Apply speech habits if configured
        let processedText = textToSpeak!;
        if (selectedVoiceConfig?.speechHabits) {
            // Apply speech habits as a simple prefix/suffix for now
            // More sophisticated processing could be added later
            // For example, if speechHabits contains "喜欢用'嗯'开头", prepend it
            if (selectedVoiceConfig.speechHabits.includes('开头')) {
                const prefix = selectedVoiceConfig.speechHabits.match(/['"]([^'"]+)['"]/)?.[1] || '';
                if (prefix && !processedText.startsWith(prefix)) {
                    processedText = `${prefix}，${processedText}`;
                }
            }
        }

        const filename = `audio_${panelId}_${Date.now()}.mp3`;
        const outputDir = path.join("public", "audio", projectId);

        const audioUrl = await generateSpeech(processedText, selectedVoiceConfig, filename, outputDir);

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
