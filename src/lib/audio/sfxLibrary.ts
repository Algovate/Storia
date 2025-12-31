/**
 * Enhanced Sound Effects Library
 * Provides access functions for the SFX library data
 */

import { EnhancedSoundEffect, SFXCategory } from './sfxCategories';
import sfxDataRaw from './data/sfxData.json';

// Type assertion for JSON import
const ENHANCED_SFX_LIBRARY: EnhancedSoundEffect[] = sfxDataRaw as EnhancedSoundEffect[];

// Type mapping for backward compatibility
const TYPE_TO_ID_MAP: Record<string, string> = {
    // Impact types
    'impact': 'impact_hit_boom',
    'explosion': 'impact_explosion_large',
    'thud': 'impact_hit_thud',
    'crash': 'impact_crash_metal',
    'bang': 'impact_hit_bang',
    'punch': 'impact_punch_heavy',
    // Movement types
    'whoosh': 'trans_whoosh_fast',
    'swoosh': 'trans_swoosh',
    // Foley types
    'footstep': 'foley_footsteps_walk',
    'door': 'foley_door_open',
    'glass': 'foley_glass_break',
    'metal': 'foley_metal_clang',
    // Environment types
    'splash': 'env_water_splash',
    'wind': 'env_wind_strong',
    'fire': 'env_fire_crackle',
    'water': 'env_water_stream',
    'electric': 'env_thunder_crack',
    'rain': 'env_rain_heavy',
    // UI types
    'click': 'ui_click',
    'pop': 'emotion_comedy_pop',
};

// ============================================================================
// Library Access Functions
// ============================================================================

/** Get all sound effects */
export function getAllSFX(): EnhancedSoundEffect[] {
    return ENHANCED_SFX_LIBRARY;
}

/** Get sound effect by ID */
export function getEnhancedSfxById(id: string): EnhancedSoundEffect | undefined {
    return ENHANCED_SFX_LIBRARY.find(sfx => sfx.id === id);
}

/** Get sound effects by category */
export function getSfxByCategory(category: SFXCategory): EnhancedSoundEffect[] {
    return ENHANCED_SFX_LIBRARY.filter(sfx => sfx.category === category);
}

/** Get sound effects by category and subcategory */
export function getSfxBySubcategory(category: SFXCategory, subcategory: string): EnhancedSoundEffect[] {
    return ENHANCED_SFX_LIBRARY.filter(sfx => sfx.category === category && sfx.subcategory === subcategory);
}

/** Search sound effects by query */
export function searchSFX(query: string): EnhancedSoundEffect[] {
    const q = query.toLowerCase().trim();
    if (!q) return ENHANCED_SFX_LIBRARY;

    return ENHANCED_SFX_LIBRARY.filter(sfx =>
        sfx.name.toLowerCase().includes(q) ||
        sfx.nameEn?.toLowerCase().includes(q) ||
        sfx.tags?.some(tag => tag.toLowerCase().includes(q)) ||
        sfx.description?.toLowerCase().includes(q) ||
        sfx.id.toLowerCase().includes(q)
    );
}

/** Get default SFX by type (backward compatibility) */
export function getEnhancedDefaultSFXByType(type: string): EnhancedSoundEffect | undefined {
    // 1. Try exact map match
    const libraryId = TYPE_TO_ID_MAP[type.toLowerCase()];
    if (libraryId) {
        const exact = getEnhancedSfxById(libraryId);
        if (exact) return exact;
    }

    // 2. Fallback: Search by tags/subcategory matching the type
    // This provides a fallback if the mapped ID is missing but other suitable SFX exist
    const candidates = searchSFX(type);
    return candidates.length > 0 ? candidates[0] : undefined;
}

/** Get all SFX candidates for a type (for robust resolution) */
export function getEnhancedCandidatesByType(type: string): EnhancedSoundEffect[] {
    const candidates: EnhancedSoundEffect[] = [];

    // 1. Try exact map match as primary candidate
    const libraryId = TYPE_TO_ID_MAP[type.toLowerCase()];
    if (libraryId) {
        const exact = getEnhancedSfxById(libraryId);
        if (exact) candidates.push(exact);
    }

    // 2. Add others matching the type
    const others = searchSFX(type).filter(s => s.id !== libraryId);
    candidates.push(...others);

    return candidates;
}

/** Get SFX grouped by category */
export function getSfxGroupedByCategory(): Record<SFXCategory, EnhancedSoundEffect[]> {
    return ENHANCED_SFX_LIBRARY.reduce((acc, sfx) => {
        if (!acc[sfx.category]) acc[sfx.category] = [];
        acc[sfx.category].push(sfx);
        return acc;
    }, {} as Record<SFXCategory, EnhancedSoundEffect[]>);
}

/** Get loopable sound effects */
export function getLoopableSFX(): EnhancedSoundEffect[] {
    return ENHANCED_SFX_LIBRARY.filter(sfx => sfx.loop === true);
}

/** Get sound effects by intensity */
export function getSfxByIntensity(intensity: 'soft' | 'medium' | 'hard'): EnhancedSoundEffect[] {
    return ENHANCED_SFX_LIBRARY.filter(sfx => sfx.intensity === intensity);
}

// Re-export for backward compatibility
export { ENHANCED_SFX_LIBRARY };
