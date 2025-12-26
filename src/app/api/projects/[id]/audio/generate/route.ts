import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { generateSpeech } from "@/lib/audio";
import { getProjectId, handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/apiUtils";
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

        // Fetch panel to get dialogue and character info (we might need to infer character)
        const panel = await prisma.panel.findUnique({
            where: { id: panelId },
            include: { project: true } // Could verify project match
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

        if (!textToSpeak) {
            return badRequestResponse("No text available for narration/dialogue");
        }

        // Validate that text has actual content (not just punctuation)
        const hasContent = /[a-zA-Z0-9\u4e00-\u9fa5]/.test(textToSpeak);
        if (!hasContent) {
            return badRequestResponse("Text contains only punctuation, cannot generate audio. Please edit the dialogue or adding specific narration text.");
        }

        // Determine voice: Use provided -> Character's voice (if we can link it) -> Default
        // Linking Panel -> Character is hard without explicit link. 
        // For now, default to "alloy" if not provided.
        const selectedVoiceId = voiceId || "alloy";

        const filename = `audio_${panelId}_${Date.now()}.mp3`;
        const outputDir = path.join("public", "audio", projectId);

        const audioUrl = await generateSpeech(textToSpeak, selectedVoiceId, filename, outputDir);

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
