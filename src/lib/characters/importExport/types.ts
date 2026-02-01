/**
 * Character Import/Export Types
 *
 * Defines TypeScript interfaces for character import/export functionality
 */

/**
 * Export metadata stored in metadata.json
 */
export interface ExportMetadata {
  version: string;
  exportType: 'character';
  exportDate: string;
  source: {
    type: 'episode' | 'series';
    id: string;
    name: string;
  };
  characterCount: number;
  totalForms: number;
  totalImages: number;
}

/**
 * Voice configuration for a character
 */
export interface VoiceConfig {
  voiceId?: string | null;
  timbre?: 'light' | 'thick' | null;
  speed?: 'slow' | 'normal' | 'fast' | null;
  emotionVariation?: boolean;
  speechHabits?: string | null;
}

/**
 * Character data stored in character.json
 */
export interface CharacterExportData {
  name: string;
  description?: string | null;
  appearance?: string | null;
  clothing?: string | null;
  colors?: string | null;
  personality?: string | null;
  gender?: 'male' | 'female' | 'other' | null;
  ageRange?: 'child' | 'teen' | 'adult' | 'elder' | null;
  profession?: string | null;
  storyRole?: 'protagonist' | 'antagonist' | 'supporting' | null;
  background?: string | null;
  voiceConfig?: VoiceConfig | null;
  isMain: boolean;
  defaultFormName?: string | null;
  formsCount: number;
}

/**
 * Reference images for a character form
 */
export interface ReferenceImages {
  threeView?: string | null;
  faceSheet?: string | null;
  itemDesign?: string | null;
  actionPose?: string | null;
  outfitDesign?: string | null;
}

/**
 * Character form data stored in form.json
 */
export interface CharacterFormExportData {
  name: string;
  description?: string | null;
  appearance?: string | null;
  clothing?: string | null;
  colors?: string | null;
  order: number;
  referenceImages: ReferenceImages;
}

/**
 * Complete character data with all forms for import
 */
export interface CharacterImportData {
  id: string; // Original character ID from export
  character: CharacterExportData;
  forms: Array<CharacterFormExportData & { id: string }>; // Include form ID for file paths
}

/**
 * Checksums for file integrity validation
 */
export interface Checksums {
  [filePath: string]: string; // SHA-256 hash
}

/**
 * Export options
 */
export interface ExportOptions {
  characterIds?: string[];
  format?: 'zip';
}

/**
 * Import options
 */
export interface ImportOptions {
  conflictResolution?: 'skip' | 'rename' | 'replace';
}

/**
 * Conflict resolution result
 */
export interface ConflictResolution {
  action: 'skip' | 'import';
  newName?: string;
  replaceId?: string; // ID of character to replace
}

/**
 * Import result for a single character
 */
export interface CharacterImportResult {
  originalName: string;
  importedName?: string;
  status: 'imported' | 'skipped' | 'error';
  error?: string;
  characterId?: string;
}

/**
 * Complete import results
 */
export interface ImportResults {
  imported: CharacterImportResult[];
  skipped: CharacterImportResult[];
  errors: CharacterImportResult[];
  message: string;
}

/**
 * Task metadata for export tasks
 */
export interface ExportTaskMetadata {
  sourceType: 'episode' | 'series';
  sourceId: string;
  characterIds?: string[];
  format: 'zip';
}

/**
 * Task metadata for import tasks
 */
export interface ImportTaskMetadata {
  targetType: 'episode' | 'series';
  targetId: string;
  zipFilePath: string;
  conflictResolution: 'skip' | 'rename' | 'replace';
}

/**
 * Progress callback for long-running operations
 */
export type ProgressCallback = (progress: number, message?: string) => void;

/**
 * Uploaded image mapping (formId_imageType -> public URL)
 */
export type UploadedImagesMap = Map<string, string>;
