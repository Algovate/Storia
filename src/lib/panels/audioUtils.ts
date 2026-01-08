interface Track {
    type: string;
    audioUrl?: string;
    status?: string;
}

interface Spec {
    speechTracks?: Track[];
}

/**
 * Resolves the main audio URL for a panel, prioritizing V2 speech tracks over legacy fields.
 * Strictly checks speechTracks for valid audio.
 * Legacy `audioUrl` is ignored if backward compatibility is disabled.
 */
export function resolvePanelAudioUrl(
    panel: {
        audioUrl?: string | null;
        soundDesignSpec?: string | object | null
    }
): string | null {
    let spec: Spec | null = null;

    if (typeof panel.soundDesignSpec === 'string') {
        try {
            spec = JSON.parse(panel.soundDesignSpec);
        } catch {
            return null;
        }
    } else if (typeof panel.soundDesignSpec === 'object') {
        spec = panel.soundDesignSpec as Spec;
    }

    if (spec?.speechTracks && Array.isArray(spec.speechTracks) && spec.speechTracks.length > 0) {
        // Priority 1: Narration track that has a URL
        const narration = spec.speechTracks.find((t) => t.type === 'narration' && t.audioUrl && t.status === 'success');
        if (narration?.audioUrl) return narration.audioUrl;

        // Priority 2: Any successful track that has a URL
        const anyTrack = spec.speechTracks.find((t) => t.audioUrl && t.status === 'success');
        if (anyTrack?.audioUrl) return anyTrack.audioUrl;
    }

    return null;
}
