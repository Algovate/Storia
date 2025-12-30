/**
 * Sound Effect Categories and Type Definitions
 * Defines the hierarchical category structure for the SFX library
 */

// ============================================================================
// Category Types
// ============================================================================

export const SFX_CATEGORIES = {
    impact: {
        label: '撞击',
        labelEn: 'Impact',
        icon: 'Zap',
        subcategories: {
            punch: { label: '拳击', labelEn: 'Punch' },
            explosion: { label: '爆炸', labelEn: 'Explosion' },
            crash: { label: '碰撞', labelEn: 'Crash' },
            hit: { label: '击打', labelEn: 'Hit' },
        },
    },
    environment: {
        label: '环境',
        labelEn: 'Environment',
        icon: 'Trees',
        subcategories: {
            rain: { label: '雨', labelEn: 'Rain' },
            wind: { label: '风', labelEn: 'Wind' },
            fire: { label: '火', labelEn: 'Fire' },
            water: { label: '水', labelEn: 'Water' },
            thunder: { label: '雷电', labelEn: 'Thunder' },
        },
    },
    foley: {
        label: '拟音',
        labelEn: 'Foley',
        icon: 'Footprints',
        subcategories: {
            footsteps: { label: '脚步', labelEn: 'Footsteps' },
            doors: { label: '门', labelEn: 'Doors' },
            cloth: { label: '布料', labelEn: 'Cloth' },
            glass: { label: '玻璃', labelEn: 'Glass' },
            metal: { label: '金属', labelEn: 'Metal' },
        },
    },
    ui: {
        label: 'UI',
        labelEn: 'UI',
        icon: 'MousePointer',
        subcategories: {
            click: { label: '点击', labelEn: 'Click' },
            hover: { label: '悬停', labelEn: 'Hover' },
            notification: { label: '通知', labelEn: 'Notification' },
            confirm: { label: '确认', labelEn: 'Confirm' },
        },
    },
    transition: {
        label: '转场',
        labelEn: 'Transition',
        icon: 'Layers',
        subcategories: {
            whoosh: { label: '呼啸', labelEn: 'Whoosh' },
            swoosh: { label: '嗖嗖', labelEn: 'Swoosh' },
            rise: { label: '上升', labelEn: 'Rise' },
            drop: { label: '下落', labelEn: 'Drop' },
        },
    },
    emotion: {
        label: '情绪',
        labelEn: 'Emotion',
        icon: 'Heart',
        subcategories: {
            tension: { label: '紧张', labelEn: 'Tension' },
            relief: { label: '释然', labelEn: 'Relief' },
            shock: { label: '震惊', labelEn: 'Shock' },
            comedy: { label: '喜剧', labelEn: 'Comedy' },
        },
    },
} as const;

export type SFXCategory = keyof typeof SFX_CATEGORIES;
export type SFXSubcategory<T extends SFXCategory> = keyof typeof SFX_CATEGORIES[T]['subcategories'];

// ============================================================================
// Sound Effect Interface
// ============================================================================

export interface EnhancedSoundEffect {
    /** Unique identifier */
    id: string;
    /** Display name (Chinese) */
    name: string;
    /** Display name (English) for search */
    nameEn?: string;
    /** Primary category */
    category: SFXCategory;
    /** Subcategory within the primary category */
    subcategory?: string;
    /** Audio file name (relative to public/sfx/) */
    filename: string;
    /** Duration in seconds */
    duration?: number;
    /** Search tags */
    tags?: string[];
    /** Sound intensity */
    intensity?: 'soft' | 'medium' | 'hard';
    /** Whether the sound can be looped (ambient sounds) */
    loop?: boolean;
    /** Description of the sound */
    description?: string;

    // Source Attribution (for licensed SFX from external libraries)
    /** Source library (e.g., 'freesound', 'zapsplat', 'sonniss', 'custom') */
    source?: 'freesound' | 'zapsplat' | 'sonniss' | 'epidemic' | 'artlist' | 'custom';
    /** Original ID from source library */
    sourceId?: string;
    /** Author/creator name */
    author?: string;
    /** License type (e.g., 'CC0', 'CC-BY', 'Royalty-Free') */
    license?: 'CC0' | 'CC-BY' | 'CC-BY-NC' | 'Royalty-Free' | 'Custom';
    /** URL to original source */
    sourceUrl?: string;
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Get all category keys
 */
export function getCategoryKeys(): SFXCategory[] {
    return Object.keys(SFX_CATEGORIES) as SFXCategory[];
}

/**
 * Get category info by key
 */
export function getCategoryInfo(category: SFXCategory) {
    return SFX_CATEGORIES[category];
}

/**
 * Get subcategory labels for a category
 */
export function getSubcategoryLabels(category: SFXCategory): { key: string; label: string; labelEn: string }[] {
    const cat = SFX_CATEGORIES[category];
    return Object.entries(cat.subcategories).map(([key, value]) => ({
        key,
        label: value.label,
        labelEn: value.labelEn,
    }));
}

/**
 * Search helper: check if a term matches category or subcategory labels
 */
export function matchesCategorySearch(category: SFXCategory, subcategory: string | undefined, searchTerm: string): boolean {
    const term = searchTerm.toLowerCase();
    const cat = SFX_CATEGORIES[category];

    // Match category
    if (cat.label.toLowerCase().includes(term) || cat.labelEn.toLowerCase().includes(term)) {
        return true;
    }

    // Match subcategory
    if (subcategory && subcategory in cat.subcategories) {
        const subcats = cat.subcategories as Record<string, { label: string; labelEn: string }>;
        const subcat = subcats[subcategory];
        if (subcat && (subcat.label.toLowerCase().includes(term) || subcat.labelEn.toLowerCase().includes(term))) {
            return true;
        }
    }

    return false;
}
