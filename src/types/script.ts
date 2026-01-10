/**
 * Types for the story-to-script pipeline helper.
 */
export type ScriptDetailLevel = "low" | "medium" | "high";

/**
 * Text range in the source story
 */
export interface TextRange {
  startLine: number;
  endLine: number;
  startChar: number;
  endChar: number;
}

/**
 * Quality score for AI-generated beat analysis
 */
export interface QualityScore {
  completeness: number; // 0-1: Has enough information to generate scenes
  coherence: number; // 0-1: Dialogue and summary consistency
  visualClarity: number; // 0-1: Has clear camera/visual hints
}

export interface ScriptBeat {
  id: string;
  title: string;
  summary: string;
  dialogue?: string;
  emotion?: string;
  reference?: string;
  cameraHint?: string;
  note?: string;
}

/**
 * Enhanced Script Beat with text mapping and quality metrics
 */
export interface EnhancedScriptBeat extends ScriptBeat {
  // Source text position mapping
  sourceRange?: TextRange;
  // Associated scene IDs
  sceneIds?: string[];
  // AI parsing quality score
  qualityScore?: QualityScore;
}

export interface ScriptResult {
  scriptText: string;
  beats: ScriptBeat[];
  detailLevel: ScriptDetailLevel;
}

/**
 * Enhanced Script Result with mapping information
 */
export interface EnhancedScriptResult extends ScriptResult {
  beats: EnhancedScriptBeat[];
}
