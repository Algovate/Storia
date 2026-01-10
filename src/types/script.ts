/**
 * Types for the story-to-script pipeline helper.
 */
export type ScriptDetailLevel = "low" | "medium" | "high";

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

export interface ScriptResult {
  scriptText: string;
  beats: ScriptBeat[];
  detailLevel: ScriptDetailLevel;
}
