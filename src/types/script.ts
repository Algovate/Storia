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

export interface ScriptResult {
  scriptText: string;
  detailLevel: ScriptDetailLevel;
}
