/**
 * Shared types for end frame generation and continuation chains
 */

/**
 * End frame enrichment data for better action differentiation
 */
export interface EndFrameEnrichment {
    /** Enhanced action description */
    reasoning?: string;
    /** Scene composition layers */
    staging?: {
        foreground?: string;
        midground?: string;
        background?: string;
    };
    /** Action semantic information */
    actionSemantic?: {
        intensity: string;
        category: string;
        phase: string;
    };
}

/**
 * Chain context for continuation chain end frames
 */
export interface EndFrameChainContext {
    /** Whether the panel is in a continuation chain */
    isInChain: boolean;
    /** Progress ratio within the chain timeline (0-1) */
    progressRatio: number;
    /** Action description from the chain head panel */
    chainHeadAction?: string;
}

/**
 * Continuation chain context for a panel
 */
export interface ContinuationChainContext {
    /** Whether the panel is part of a chain */
    isInChain: boolean;
    /** Whether this is the first panel in the chain */
    isChainHead: boolean;
    /** ID of the chain head panel */
    chainHeadId: string | null;
    /** Action description from the chain head */
    chainHeadAction: string | null;
    /** Enrichment data from the chain head (if available) */
    chainHeadEnrichment: object | null;
    /** Position in chain (0-based) */
    positionInChain: number;
    /** Total number of panels in the chain */
    chainLength: number;
    /** Total duration of all panels in the chain (seconds) */
    chainTotalDuration: number;
    /** Duration of the current panel */
    currentDuration: number;
    /** Progress ratio of current panel within chain timeline (0-1) */
    progressRatio: number;
    /** IDs of all panels in the chain, ordered */
    /** IDs of all panels in the chain, ordered */
    chainPanelIds: string[];
    /** Index of the chain head panel (from order field) */
    chainHeadIndex?: number;
    /** Start time of this panel relative to chain start (seconds) */
    startTimeInChain?: number;
}

/**
 * Result of chain end frame validation
 */
export interface ChainValidationResult {
    /** Whether all chain panels have required end frames */
    valid: boolean;
    /** IDs of panels missing end frames */
    missingEndFrameIds: string[];
    /** Grouped by chain */
    chainGroups: Array<{
        headId: string;
        panelIds: string[];
        missingCount: number;
    }>;
}
