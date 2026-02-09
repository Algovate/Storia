
/**
 * Sanitize filename to be safe for filesystem and consistent across export modules
 * Preserves UTF-8 characters (like Chinese) while removing dangerous chars
 */
export function sanitizeFilename(name: string): string {
    if (!name) return "untitled";
    // Replace / \ : * ? " < > | with _
    // Trim whitespace
    const sanitized = name.replace(/[\/\\:*?"<>|]/g, '_').trim();
    return sanitized || `asset_${Date.now()}`;
}

/**
 * Split character string from database (which might be CSV or JSON)
 */
export function splitCharactersString(chars: string): string[] {
    if (!chars) return [];

    // Try parsing as JSON first (common in newer data)
    try {
        const parsed = JSON.parse(chars);
        if (Array.isArray(parsed)) {
            return parsed.map(s => String(s).trim()).filter(Boolean);
        }
    } catch (e) {
        // Not JSON, continue to CSV split
    }

    // Handle "Alice, Bob" or "Alice，Bob"
    return chars.split(/[,，]/).map((s: string) => {
        // clean up potential leftover JSON artifacts if mixed format
        return s.replace(/[\[\]"]/g, '').trim();
    }).filter(Boolean);
}
