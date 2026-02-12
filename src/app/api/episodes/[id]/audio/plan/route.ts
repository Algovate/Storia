import { NextRequest, NextResponse } from "next/server";
import { isAudioEnabled } from "@/lib/config/server";
import prisma from "@/lib/infra/db";
import { unifiedAI } from "@/lib/ai/unifiedClient";

import { parseSoundDesignSpec, serializeSoundDesignSpec, findCharacterFromDialogue } from "@/lib/audio/soundDesign";
import { z } from "zod";
import type { SpeechTrack } from "@/types/audioDirectorPlan";

const requestSchema = z.object({
    panelId: z.string(),
    narration: z.string().nullable().optional(),
    dialogue: z.string().nullable().optional(),
});

const AI_TIMELINE_PLANNING_PROMPT = `You are an Audio Director for motion comics. Analyze the following panel content and plan an optimal speech timeline.

## Panel Information
- Narration: {narration}
- Dialogue: {dialogue}
- Emotion: {emotion}
- Scene Mood: {sceneMood}

## Current Tracks (if any)
{currentTracks}

## Your Task
1. Determine the ideal order of speech elements (narration before dialogue? After?)
2. Estimate natural pauses between segments (longer pauses for dramatic moments)
3. Suggest emotion/tone for each segment
4. Assign startTime for each track to create natural flow

## Output Format (JSON)
{
  "tracks": [
    {
      "id": "existing-track-id or NEW",
      "type": "narration" | "dialogue",
      "speakerName": "旁白" | "CharacterName",
      "text": "The text content",
      "startTime": 0.0,
      "duration": 2.5,
      "emotion": "neutral" | "excited" | "sad" | etc
    }
  ],
  "totalDuration": 8.0,
  "directorNotes": "Brief explanation of timing choices"
}`;

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        // Check if audio features are enabled
        const audioEnabled = await isAudioEnabled();
        if (!audioEnabled) {
            return NextResponse.json(
                { error: "音频功能已禁用，请联系管理员" },
                { status: 403 }
            );
        }

        const resolvedParams = await params;
        const episodeId = resolvedParams.id;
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
            return NextResponse.json({ error: "Panel not found" }, { status: 404 });
        }

        // Parse existing spec
        const spec = parseSoundDesignSpec(panel.soundDesignSpec);
        const currentTracks = spec?.speechTracks || [];

        // Build prompt
        const prompt = AI_TIMELINE_PLANNING_PROMPT
            .replace("{narration}", reqNarration ?? "(none)")
            .replace("{dialogue}", reqDialogue ?? panel.dialogue ?? "(none)")
            .replace("{emotion}", panel.emotion || "neutral")
            .replace("{sceneMood}", panel.scene?.mood || "neutral")
            .replace("{currentTracks}", currentTracks.length > 0
                ? JSON.stringify(currentTracks.map(t => ({
                    id: t.id,
                    type: t.type,
                    speakerName: t.speakerName,
                    text: t.text,
                    startTime: t.startTime,
                    duration: t.duration
                })), null, 2)
                : "(no existing tracks)"
            );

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
        const newTracks: SpeechTrack[] = aiPlan.tracks.map((t: typeof aiPlan.tracks[number]) => {
            // Try to find existing track to preserve audioUrl
            const existing = currentTracks.find(ct => ct.id === t.id);

            // Detect character from dialogue text (same logic as batch generation)
            let detectedCharacterId = existing?.characterId;
            let voiceConfig = existing?.voiceConfig;

            if (t.type.toLowerCase() === 'dialogue' && t.text && t.speakerName) {
                // Construct text with speaker prefix for character matching
                const textWithSpeaker = `${t.speakerName}: ${t.text}`;
                const foundChar = findCharacterFromDialogue(textWithSpeaker, characters);

                if (foundChar) {
                    detectedCharacterId = foundChar.id;

                    // Use character's voice config if available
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
                startPanelId: panelId, // Bound to the current panel being planned
                startTime: t.startTime,
                duration: t.duration,
                audioUrl: existing?.audioUrl, // Preserve if exists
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

        return NextResponse.json({
            success: true,
            tracks: newTracks,
            totalDuration: aiPlan.totalDuration,
            directorNotes: aiPlan.directorNotes
        });
    } catch (error) {
        console.error("[AI Timeline Plan] Error:", error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "Failed to plan timeline" },
            { status: 500 }
        );
    }
}
