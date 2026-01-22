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
 * Result of story summary generation (not a full script, but a condensed summary for AI context)
 */
export interface ScriptResult {
  storySummary: string; // Story summary/outline text
  detailLevel: ScriptDetailLevel;
}
