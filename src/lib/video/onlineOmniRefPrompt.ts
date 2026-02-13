import type { Character, Panel, Scene } from "@prisma/client";
import { generateOmniRefPrompt, type EpisodeContext } from "@/lib/export/prompts/omniRefPrompt";
import type { OmniReferencesPayload } from "@/lib/video/reference/mediaReferences";

type EpisodeStyleFields = {
    stylePreset?: string | null;
    styleDetail?: string | null;
    colorPalette?: string | null;
    lightingStyle?: string | null;
    textureStyle?: string | null;
    cinematicStyle?: string | null;
    toneGuideline?: string | null;
    globalNegativePrompt?: string | null;
    representationType?: string | null;
};

export function shouldUseOnlineOmniRef(referenceStrategy?: string | null): boolean {
    return referenceStrategy === "OMNI_REF";
}

export function toOmniRefEpisodeContext(source?: EpisodeStyleFields | null): EpisodeContext {
    return {
        stylePreset: source?.stylePreset ?? null,
        styleDetail: source?.styleDetail ?? null,
        colorPalette: source?.colorPalette ?? null,
        lightingStyle: source?.lightingStyle ?? null,
        textureStyle: source?.textureStyle ?? null,
        cinematicStyle: source?.cinematicStyle ?? null,
        toneGuideline: source?.toneGuideline ?? null,
        negativePrompt: source?.globalNegativePrompt ?? null,
        representationType: source?.representationType ?? null,
    };
}

export function buildOnlineOmniRefPrompt(args: {
    scene?: Scene | null;
    panel: Panel;
    characters: Character[];
    episodeContext?: EpisodeContext;
    fallbackAction?: string;
    references?: OmniReferencesPayload;
    mediaReferencePolicy?: "IMAGE_ONLY" | "MULTI_MODAL";
}): string {
    const { scene, panel, characters, episodeContext, fallbackAction, references, mediaReferencePolicy } = args;
    if (!scene) {
        return (fallbackAction || panel.imagePrompt || panel.action || "").trim();
    }

    const prompt = generateOmniRefPrompt(scene, [panel], characters, episodeContext).trim();
    const withMedia = mediaReferencePolicy === "MULTI_MODAL"
        ? appendMediaReferenceHints(prompt, references)
        : prompt;
    return withMedia || (fallbackAction || panel.imagePrompt || panel.action || "").trim();
}

function appendMediaReferenceHints(basePrompt: string, references?: OmniReferencesPayload): string {
    if (!references) return basePrompt;

    const lines: string[] = [];
    if (references.videoClips.length > 0) {
        lines.push("### 视频参考片段");
        for (const clip of references.videoClips.slice(0, 5)) {
            lines.push(`- ${clip.label} (${clip.role})`);
        }
    }

    if (references.audioClips.length > 0) {
        lines.push("### 音频参考片段");
        for (const clip of references.audioClips.slice(0, 5)) {
            lines.push(`- ${clip.label} (${clip.role})`);
        }
    }

    if (lines.length === 0) return basePrompt;
    return `${basePrompt}\n\n${lines.join("\n")}`;
}
