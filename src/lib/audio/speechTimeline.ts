import { v4 as uuidv4 } from 'uuid';
import { Panel, Character, SpeechTrack, SoundDesignSpec } from "@/types/episode";
import { findCharacterFromDialogue, createVoiceLineSpec } from "@/lib/audio/soundDesign";
import { parseMultiSpeakerDialogue } from "@/lib/tts/promptBuilder";
import { recommendNarrationVoiceConfig } from "@/lib/voice/narrationRecommendation";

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
        narration?: string | null;
        emotion?: string | null;
        soundDesignSpec?: SoundDesignSpec | null;
    },
    characters: Character[],
    styleDetail?: string | null,
    stylePreset?: string | null
): SpeechTrack[] {
    const tracks: SpeechTrack[] = [];
    let currentTime = 0;

    // 1. Narration Track (if present)
    if (panel.narration && panel.narration.trim()) {
        const text = panel.narration.trim();
        const estimatedDuration = estimateDuration(text);

        // Use existing spec config or recommend new one
        const voiceConfig = panel.soundDesignSpec?.narration?.voiceConfig ||
            recommendNarrationVoiceConfig(styleDetail, stylePreset);

        tracks.push({
            id: uuidv4(),
            type: 'narration',
            speakerName: 'Narrator',
            text: text,
            voiceConfig: voiceConfig,
            startTime: parseFloat(currentTime.toFixed(2)),
            duration: estimatedDuration,
            status: 'pending'
        });

        currentTime += estimatedDuration + PAUSE_BETWEEN_TRACKS;
    }

    // 2. Dialogue Tracks (if present)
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
                const tempChar: Character = foundChar || {
                    id: 'unknown',
                    episodeId: 'unknown',
                    name: speaker.speaker,
                    appearance: '',
                    clothing: '',
                    colors: '',
                    isMain: false,
                    personality: null,
                    description: null
                } as Character;

                const text = speaker.text;
                const estimatedDuration = estimateDuration(text);

                // Get voice config from spec if it matches, or generate new
                // TODO: Logic to match specific track in spec is complex if tracks change
                // For now, generate fresh based on character
                const voiceSpec = createVoiceLineSpec(tempChar, panel.emotion || undefined);
                const voiceConfig = voiceSpec?.voiceConfig || { voiceId: "Puck" }; // Fallback

                tracks.push({
                    id: uuidv4(),
                    type: 'dialogue',
                    speakerName: speaker.speaker,
                    characterId: foundChar?.id,
                    text: text,
                    voiceConfig: voiceConfig,
                    emotion: voiceSpec?.emotionOverride,
                    startTime: parseFloat(currentTime.toFixed(2)),
                    duration: estimatedDuration,
                    status: 'pending'
                });

                currentTime += estimatedDuration + PAUSE_BETWEEN_TRACKS; // Slight pause between speakers
            }
        } else {
            // Single speaker handling (fallback)
            const text = rawDialogue; // Whole text if parsing failed? Or clean "Name: Text" -> "Text"?
            // parseMultiSpeakerDialogue returns null if it's "Single line" or "No format"
            // We need to extract speaker if possible, or treat as generic

            const foundChar = findCharacterFromDialogue(text, characters);
            const cleanText = text.replace(/^[^:：]+[:：]\s*/, ""); // Remove "Name:" prefix if present

            const estimatedDuration = estimateDuration(cleanText);

            // Voice config
            const tempChar: Character = foundChar || {
                id: 'unknown',
                episodeId: 'unknown',
                name: 'Unknown',
                appearance: '',
                clothing: '',
                colors: '',
                isMain: false,
                personality: null,
                description: null
            } as Character;

            const voiceSpec = createVoiceLineSpec(tempChar, panel.emotion || undefined);
            const voiceConfig = voiceSpec?.voiceConfig || { voiceId: "Puck" }; // Fallback

            tracks.push({
                id: uuidv4(),
                type: 'dialogue',
                speakerName: foundChar?.name || 'Character',
                characterId: foundChar?.id,
                text: cleanText,
                voiceConfig: voiceConfig,
                emotion: voiceSpec?.emotionOverride,
                startTime: parseFloat(currentTime.toFixed(2)),
                duration: estimatedDuration,
                status: 'pending'
            });

            currentTime += estimatedDuration;
        }
    }

    return tracks;
}
