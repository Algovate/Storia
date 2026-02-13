export interface OmniReferenceImage {
    url: string;
    label: string;
    role: "start" | "end" | "style" | "character" | "scene" | "item" | "other";
    order: number;
    weight?: number;
}

export interface OmniReferenceVideoClip {
    url: string;
    label: string;
    role: "character_motion" | "prev_shot" | "style_motion" | "other";
    order: number;
    weight?: number;
}

export interface OmniReferenceAudioClip {
    url: string;
    label: string;
    role: "voice_style" | "ambience" | "music_mood" | "prev_shot_audio" | "other";
    order: number;
    weight?: number;
}

export interface OmniReferencesPayload {
    images: OmniReferenceImage[];
    videoClips: OmniReferenceVideoClip[];
    audioClips: OmniReferenceAudioClip[];
}

function dedupeByUrl<T extends { url: string }>(items: T[]): T[] {
    const seen = new Set<string>();
    const result: T[] = [];
    for (const item of items) {
        if (!item.url || seen.has(item.url)) continue;
        seen.add(item.url);
        result.push(item);
    }
    return result;
}

export function buildImageReferencesFromUrls(urls: string[]): OmniReferenceImage[] {
    return dedupeByUrl(
        urls.map((url, index) => ({
            url,
            label: `image_ref_${index + 1}`,
            role: index === 0 ? "start" as const : "other" as const,
            order: index,
        }))
    );
}

export function collectPanelMediaReferences(panel: {
    order: number;
    characterReferenceUrl?: string | null;
    videoUrl?: string | null;
    aiVideoUrl?: string | null;
    audioUrl?: string | null;
}, allPanels?: Array<{
    order: number;
    videoUrl?: string | null;
    aiVideoUrl?: string | null;
    audioUrl?: string | null;
}>): { videoClips: OmniReferenceVideoClip[]; audioClips: OmniReferenceAudioClip[] } {
    const prevPanel = allPanels?.find((candidate) => candidate.order === panel.order - 1);

    const videoCandidates: OmniReferenceVideoClip[] = [
        panel.characterReferenceUrl ? {
            url: panel.characterReferenceUrl,
            label: "character_reference_video",
            role: "character_motion",
            order: 0,
            weight: 1,
        } : null,
        prevPanel?.aiVideoUrl ? {
            url: prevPanel.aiVideoUrl,
            label: "previous_shot_ai_video",
            role: "prev_shot",
            order: 1,
            weight: 0.7,
        } : null,
        prevPanel?.videoUrl ? {
            url: prevPanel.videoUrl,
            label: "previous_shot_video",
            role: "prev_shot",
            order: 2,
            weight: 0.6,
        } : null,
    ].filter(Boolean) as OmniReferenceVideoClip[];

    const audioCandidates: OmniReferenceAudioClip[] = [
        prevPanel?.audioUrl ? {
            url: prevPanel.audioUrl,
            label: "previous_shot_audio",
            role: "prev_shot_audio",
            order: 0,
            weight: 0.6,
        } : null,
        panel.audioUrl ? {
            url: panel.audioUrl,
            label: "panel_audio_style",
            role: "voice_style",
            order: 1,
            weight: 0.8,
        } : null,
    ].filter(Boolean) as OmniReferenceAudioClip[];

    return {
        videoClips: dedupeByUrl(videoCandidates),
        audioClips: dedupeByUrl(audioCandidates),
    };
}

