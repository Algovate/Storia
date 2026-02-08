/**
 * Shared utility functions for context tab components
 */

export interface EvidenceRef {
    id: string;
    content: string;
}

/**
 * Parse evidence references from raw string
 */
export function parseEvidenceRefs(raw?: string | null): EvidenceRef[] {
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            // New format: object array with id and content
            if (parsed.length > 0 && typeof parsed[0] === 'object' && 'id' in parsed[0] && 'content' in parsed[0]) {
                return parsed;
            }
            // Legacy format: string array - convert to structured format
            return parsed.map((item, idx) => {
                const str = String(item).trim();
                if (!str) return null;
                // Try to extract "E1: content" format
                const match = str.match(/^(E\d+):\s*(.+)$/);
                return match
                    ? { id: match[1], content: match[2].trim() }
                    : { id: `E${idx + 1}`, content: str };
            }).filter((ref): ref is EvidenceRef => ref !== null);
        }
    } catch {
        // Fallback: treat as newline-separated text
        return raw.split(/[\n]/)
            .map((line, idx) => {
                const trimmed = line.trim();
                if (!trimmed) return null;
                const match = trimmed.match(/^(E\d+):\s*(.+)$/);
                return match
                    ? { id: match[1], content: match[2].trim() }
                    : { id: `E${idx + 1}`, content: trimmed };
            })
            .filter((ref): ref is EvidenceRef => ref !== null);
    }
    return [];
}

/**
 * Parse string array from raw value (JSON array or comma/newline-separated)
 */
export function parseStringArray(raw?: string | null): string[] {
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            return parsed.map((item) => String(item).trim()).filter(Boolean);
        }
    } catch { }
    return raw.split(/[\n,]/).map(item => item.trim()).filter(Boolean);
}

/**
 * Format rhythm tag to Chinese
 */
export const RHYTHM_LABELS: Record<string, string> = {
    'slow': '缓慢',
    'normal': '正常',
    'fast': '快速',
    'dramatic': '戏剧',
    'pause': '停顿',
};

export function formatRhythmTag(tag?: string | null): string | null {
    if (!tag) return null;
    return RHYTHM_LABELS[tag.toLowerCase()] || tag;
}
