import { createSpeechTrack } from '@/lib/audio/trackFactory';
import { Panel, Character, SpeechTrack, SoundDesignSpec } from "@/types/episode";
import { findCharacterFromDialogue, createVoiceLineSpec } from "@/lib/audio/soundDesign";
import { parseMultiSpeakerDialogue } from "@/lib/tts/promptBuilder";
import { recommendNarrationVoiceConfig } from "@/lib/voice/narrationRecommendation";
import { createFallbackCharacter } from "@/lib/characters/utils";

// Constants for estimation
const CHARS_PER_SECOND_CN = 4.0; // Chinese characters per second (avg)
const CHARS_PER_SECOND_EN = 15.0; // English characters (approx w/ spaces) per second
const PAUSE_BETWEEN_TRACKS = 0.5; // Second
const MIN_DURATION = 1.0;

/**
 * Estimate speech duration based on text length and language
 */
export function estimateDuration(text: string): number {
    const cleanText = text.trim();
    if (!cleanText) return 0;

    // Simple heuristic: count Chinese characters vs others
    const cnMatch = cleanText.match(/[\u4e00-\u9fa5]/g);
    const cnCount = cnMatch ? cnMatch.length : 0;
    const enCount = cleanText.length - cnCount;

    const duration = (cnCount / CHARS_PER_SECOND_CN) + (enCount / CHARS_PER_SECOND_EN);
    return Math.max(parseFloat(duration.toFixed(2)), MIN_DURATION);
}

/**
 * Plan the speech timeline for a panel
 * Generates a list of SpeechTracks with estimated start times
 */
export function planSpeechTimeline(
    panel: {
        id?: string;
        dialogue?: string | null;
        charactersOnScreen?: string[] | null;

        emotion?: string | null;
        soundDesignSpec?: SoundDesignSpec | null;
    },
    characters: Character[],
    styleDetail?: string | null,
    stylePreset?: string | null
): SpeechTrack[] {
    const tracks: SpeechTrack[] = [];
    let currentTime = 0;

    if (panel.dialogue && panel.dialogue.trim()) {
        const rawDialogue = panel.dialogue.trim();

        // Try parsing multi-speaker
        const speakers = parseMultiSpeakerDialogue(rawDialogue);

        if (speakers && speakers.length > 0) {
            // Multi-speaker handling
            for (const speaker of speakers) {
                const foundChar = findCharacterFromDialogue(speaker.speaker + ": " + speaker.text, characters);
                // Temporarily create a dummy character for voice spec generation if none found
                // In real app, we should have robust fallback
                const tempChar: Character = foundChar || createFallbackCharacter(speaker.speaker);

                const text = speaker.text;
                const estimatedDuration = estimateDuration(text);

                // Get voice config from spec if it matches, or generate new
                // TODO: Logic to match specific track in spec is complex if tracks change
                // For now, generate fresh based on character
                const voiceSpec = createVoiceLineSpec(tempChar, panel.emotion || undefined);
                const voiceConfig = voiceSpec?.voiceConfig || { voiceId: "Puck" }; // Fallback

                tracks.push(createSpeechTrack({
                    panelId: panel.id || '',
                    type: 'dialogue',
                    speakerName: speaker.speaker,
                    characterId: foundChar?.id,
                    text: text,
                    voiceConfig: voiceConfig,
                    emotion: voiceSpec?.emotionOverride,
                    startTime: parseFloat(currentTime.toFixed(2)),
                    duration: estimatedDuration
                }));

                currentTime += estimatedDuration + PAUSE_BETWEEN_TRACKS; // Slight pause between speakers
            }
        } else {
            // Single speaker handling (fallback)
            const text = rawDialogue;

            let foundChar = findCharacterFromDialogue(text, characters);
            let speakerName = foundChar?.name;

            // Fallback: If no "Speaker: " prefix, use charactersOnScreen if available
            if (!foundChar && panel.charactersOnScreen && panel.charactersOnScreen.length > 0) {
                // If there's exactly one character on screen, they are the likely speaker
                // If multiple, still better to pick one than '角色'
                const candidateName = panel.charactersOnScreen[0];
                foundChar = characters.find(c => c.name === candidateName) || null;
                speakerName = candidateName;
            }
            const cleanText = text.replace(/^[^:：]+[:：]\s*/, ""); // Remove "Name:" prefix if present
            const estimatedDuration = estimateDuration(cleanText);

            // Voice config
            const tempChar: Character = foundChar || createFallbackCharacter(speakerName || 'Unknown');

            const voiceSpec = createVoiceLineSpec(tempChar, panel.emotion || undefined);
            const voiceConfig = voiceSpec?.voiceConfig || { voiceId: "Puck" }; // Fallback

            tracks.push(createSpeechTrack({
                panelId: panel.id || '',
                type: 'dialogue',
                speakerName: speakerName || '角色',
                characterId: foundChar?.id,
                text: cleanText,
                voiceConfig: voiceConfig,
                emotion: voiceSpec?.emotionOverride,
                startTime: parseFloat(currentTime.toFixed(2)),
                duration: estimatedDuration
            }));

            currentTime += estimatedDuration;
        }
    }

    return tracks;
}
