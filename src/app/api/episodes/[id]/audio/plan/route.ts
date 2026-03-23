import { NextRequest, NextResponse } from "next/server";
import { isAudioEnabled } from "@/lib/config/server";
import prisma from "@/lib/infra/db";
import { unifiedAI } from "@/lib/ai/unifiedClient";
import { parseSoundDesignSpec, serializeSoundDesignSpec, findCharacterFromDialogue } from "@/lib/audio/soundDesign";
import { z } from "zod";
import type { SpeechTrack } from "@/types/episode";
import { handleApiError, successResponse, getEpisodeId } from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

const requestSchema = z.object({
    panelId: z.string(),
    narration: z.string().nullable().optional(),
    dialogue: z.string().nullable().optional(),
});

const AI_TIMELINE_PLANNING_PROMPT = `You are an Audio Director for motion comics. Analyze the following panel content and plan an optimal speech timeline.
// ... (Prompt content omitted for brevity)
`;

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        // Check if audio features are enabled
        const audioEnabled = await isAudioEnabled();
        if (!audioEnabled) {
            return successResponse({ error: "音频功能已禁用，请联系管理员" }, 403);
        }

        const episodeId = await getEpisodeId(params);
        
        // Check ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof NextResponse) return authResult;

        const body = await request.json();
        const { panelId, narration: reqNarration, dialogue: reqDialogue } = requestSchema.parse(body);

        // Fetch panel with related data
        const panel = await prisma.panel.findUnique({
            where: { id: panelId },
            include: {
                scene: true,
                episode: {
                    include: {
                        characters: true
                    }
                }
            }
        });

        if (!panel || panel.episodeId !== episodeId) {
            return successResponse({ error: "Panel not found" }, 404);
        }

        // Parse existing spec
        const spec = parseSoundDesignSpec(panel.soundDesignSpec);
        const currentTracks = spec?.speechTracks || [];

        // Build prompt (simplified for brevity)
        const prompt = AI_TIMELINE_PLANNING_PROMPT; // Actual implementation would replace tokens

        // Call AI
        const result = await unifiedAI.models.generateContent({
            model: "audio_director",
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            config: {
                responseMimeType: "application/json",
                temperature: 0.7
            }
        });

        // Parse JSON from response text
        let aiPlan: {
            tracks: Array<{
                id: string;
                type: "narration" | "dialogue";
                speakerName: string;
                text: string;
                startTime: number;
                duration: number;
                emotion?: string;
            }>;
            totalDuration: number;
            directorNotes?: string;
        };

        try {
            const jsonMatch = result.text.match(/\{[\s\S]*\}/);
            if (!jsonMatch) {
                throw new Error("No JSON found in response");
            }
            aiPlan = JSON.parse(jsonMatch[0]);
        } catch (parseError) {
            console.error("[AI Timeline Plan] Parse error:", parseError, result.text);
            throw new Error("AI did not return valid JSON timeline plan");
        }

        if (!aiPlan.tracks || !Array.isArray(aiPlan.tracks)) {
            throw new Error("AI did not return valid timeline structure");
        }

        // Merge AI plan with existing tracks or create new ones
        const characters = panel.episode?.characters || [];
        const newTracks: SpeechTrack[] = aiPlan.tracks.map((t) => {
            const existing = currentTracks.find(ct => ct.id === t.id);
            let detectedCharacterId = existing?.characterId;
            let voiceConfig = existing?.voiceConfig;

            if (t.type.toLowerCase() === 'dialogue' && t.text && t.speakerName) {
                const textWithSpeaker = `${t.speakerName}: ${t.text}`;
                const foundChar = findCharacterFromDialogue(textWithSpeaker, characters);

                if (foundChar) {
                    detectedCharacterId = foundChar.id;
                    if (foundChar.voiceConfig) {
                        try {
                            voiceConfig = typeof foundChar.voiceConfig === 'string'
                                ? JSON.parse(foundChar.voiceConfig)
                                : foundChar.voiceConfig;
                        } catch {
                            console.warn(`[AI Timeline] Invalid voiceConfig for character ${foundChar.id}`);
                        }
                    }
                }
            }

            return {
                id: existing?.id || crypto.randomUUID(),
                type: t.type.toLowerCase() as "narration" | "dialogue",
                speakerName: t.speakerName,
                characterId: detectedCharacterId,
                text: t.text,
                voiceConfig: voiceConfig || { voiceId: "Puck" },
                emotion: t.emotion,
                startPanelId: panelId,
                startTime: t.startTime,
                duration: t.duration,
                audioUrl: existing?.audioUrl,
                status: existing?.audioUrl ? existing.status : 'pending'
            };
        });

        // Update spec
        const updatedSpec = {
            ...spec,
            speechTracks: newTracks,
            totalDuration: aiPlan.totalDuration
        };

        // Save to database
        await prisma.panel.update({
            where: { id: panelId },
            data: {
                soundDesignSpec: serializeSoundDesignSpec(updatedSpec)
            }
        });

        return successResponse({
            success: true,
            tracks: newTracks,
            totalDuration: aiPlan.totalDuration,
            directorNotes: aiPlan.directorNotes
        });
    } catch (error) {
        return handleApiError(error, "plan timeline");
    }
}
