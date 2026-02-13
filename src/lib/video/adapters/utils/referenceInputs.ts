import type { VideoInputs } from "@/types/shotSpec";
import { isPublicUrl, toPublicUrl } from "../gptproto/utils";

function toUsableUrl(input: string): string | null {
    const publicUrl = toPublicUrl(input);
    if (publicUrl && isPublicUrl(publicUrl)) return publicUrl;
    if (input.startsWith("http") || input.startsWith("data:")) return input;
    return null;
}

export function collectReferenceImageUrls(inputs: VideoInputs, options?: { includeStartImage?: boolean; limit?: number }): string[] {
    const includeStartImage = options?.includeStartImage ?? true;
    const limit = options?.limit;
    const sources: string[] = [];

    if (includeStartImage && inputs.startImage) {
        sources.push(inputs.startImage);
    }
    if (inputs.referenceImages && inputs.referenceImages.length > 0) {
        sources.push(...inputs.referenceImages);
    }

    const deduped: string[] = [];
    const seen = new Set<string>();
    for (const source of sources) {
        const usable = toUsableUrl(source);
        if (!usable || seen.has(usable)) continue;
        seen.add(usable);
        deduped.push(usable);
        if (typeof limit === "number" && deduped.length >= limit) break;
    }
    return deduped;
}

