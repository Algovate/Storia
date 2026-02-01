/**
 * Character Import/Export Validation
 *
 * Validation functions for ZIP structure, metadata, and character data
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type {
  ExportMetadata,
  CharacterExportData,
  CharacterFormExportData,
  Checksums,
} from './types';

const SUPPORTED_VERSION = '1.0.0';
const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB per file
const MAX_ZIP_SIZE = 1024 * 1024 * 1024; // 1GB total

/**
 * Validate export metadata structure and version
 */
export function validateMetadata(metadata: unknown): {
  valid: boolean;
  error?: string;
  data?: ExportMetadata;
} {
  if (!metadata || typeof metadata !== 'object') {
    return { valid: false, error: 'Invalid metadata: not an object' };
  }

  const meta = metadata as Partial<ExportMetadata>;

  if (!meta.version) {
    return { valid: false, error: 'Missing version in metadata' };
  }

  if (meta.version !== SUPPORTED_VERSION) {
    return {
      valid: false,
      error: `Unsupported version: ${meta.version}. Expected: ${SUPPORTED_VERSION}`,
    };
  }

  if (meta.exportType !== 'character') {
    return { valid: false, error: 'Invalid exportType: must be "character"' };
  }

  if (!meta.source || typeof meta.source !== 'object') {
    return { valid: false, error: 'Missing or invalid source in metadata' };
  }

  if (!['episode', 'series'].includes(meta.source.type || '')) {
    return { valid: false, error: 'Invalid source type: must be "episode" or "series"' };
  }

  if (!meta.source.id || !meta.source.name) {
    return { valid: false, error: 'Missing source id or name in metadata' };
  }

  if (typeof meta.characterCount !== 'number' || meta.characterCount < 1) {
    return { valid: false, error: 'Invalid characterCount: must be a positive number' };
  }

  return { valid: true, data: meta as ExportMetadata };
}

/**
 * Validate character data structure
 */
export function validateCharacterData(data: unknown): {
  valid: boolean;
  error?: string;
  data?: CharacterExportData;
} {
  if (!data || typeof data !== 'object') {
    return { valid: false, error: 'Invalid character data: not an object' };
  }

  const char = data as Partial<CharacterExportData>;

  if (!char.name || typeof char.name !== 'string' || char.name.trim().length === 0) {
    return { valid: false, error: 'Missing or invalid character name' };
  }

  if (typeof char.isMain !== 'boolean') {
    return { valid: false, error: 'Missing or invalid isMain field' };
  }

  if (typeof char.formsCount !== 'number' || char.formsCount < 1) {
    return { valid: false, error: 'Invalid formsCount: must be a positive number' };
  }

  // Validate optional enums
  if (char.gender && !['male', 'female', 'other'].includes(char.gender)) {
    return { valid: false, error: 'Invalid gender value' };
  }

  if (char.ageRange && !['child', 'teen', 'adult', 'elder'].includes(char.ageRange)) {
    return { valid: false, error: 'Invalid ageRange value' };
  }

  if (
    char.storyRole &&
    !['protagonist', 'antagonist', 'supporting'].includes(char.storyRole)
  ) {
    return { valid: false, error: 'Invalid storyRole value' };
  }

  // Validate voice config if present
  if (char.voiceConfig) {
    const vc = char.voiceConfig;
    if (vc.timbre && !['light', 'thick'].includes(vc.timbre)) {
      return { valid: false, error: 'Invalid voice timbre value' };
    }
    if (vc.speed && !['slow', 'normal', 'fast'].includes(vc.speed)) {
      return { valid: false, error: 'Invalid voice speed value' };
    }
  }

  return { valid: true, data: char as CharacterExportData };
}

/**
 * Validate character form data structure
 */
export function validateFormData(data: unknown): {
  valid: boolean;
  error?: string;
  data?: CharacterFormExportData;
} {
  if (!data || typeof data !== 'object') {
    return { valid: false, error: 'Invalid form data: not an object' };
  }

  const form = data as Partial<CharacterFormExportData>;

  if (!form.name || typeof form.name !== 'string' || form.name.trim().length === 0) {
    return { valid: false, error: 'Missing or invalid form name' };
  }

  if (typeof form.order !== 'number') {
    return { valid: false, error: 'Missing or invalid order field' };
  }

  if (!form.referenceImages || typeof form.referenceImages !== 'object') {
    return { valid: false, error: 'Missing or invalid referenceImages' };
  }

  return { valid: true, data: form as CharacterFormExportData };
}

/**
 * Validate ZIP file structure
 */
export function validateZipStructure(extractedDir: string): {
  valid: boolean;
  error?: string;
} {
  // Check required files
  const metadataPath = path.join(extractedDir, 'metadata.json');
  if (!fs.existsSync(metadataPath)) {
    return { valid: false, error: 'Missing metadata.json' };
  }

  const charactersDir = path.join(extractedDir, 'characters');
  if (!fs.existsSync(charactersDir)) {
    return { valid: false, error: 'Missing characters directory' };
  }

  // Validate metadata
  try {
    const metadataContent = fs.readFileSync(metadataPath, 'utf-8');
    const metadata = JSON.parse(metadataContent);
    const metadataValidation = validateMetadata(metadata);
    if (!metadataValidation.valid) {
      return metadataValidation;
    }
  } catch (error) {
    return { valid: false, error: `Failed to parse metadata.json: ${error}` };
  }

  // Check characters directory structure
  const characterDirs = fs
    .readdirSync(charactersDir, { withFileTypes: true })
    .filter((dirent) => dirent.isDirectory());

  if (characterDirs.length === 0) {
    return { valid: false, error: 'No character directories found' };
  }

  for (const charDir of characterDirs) {
    const charPath = path.join(charactersDir, charDir.name);
    const charJsonPath = path.join(charPath, 'character.json');

    if (!fs.existsSync(charJsonPath)) {
      return {
        valid: false,
        error: `Missing character.json in ${charDir.name}`,
      };
    }

    // Validate character.json
    try {
      const charContent = fs.readFileSync(charJsonPath, 'utf-8');
      const charData = JSON.parse(charContent);
      const charValidation = validateCharacterData(charData);
      if (!charValidation.valid) {
        return {
          valid: false,
          error: `Invalid character data in ${charDir.name}: ${charValidation.error}`,
        };
      }
    } catch (error) {
      return {
        valid: false,
        error: `Failed to parse character.json in ${charDir.name}: ${error}`,
      };
    }

    // Check forms directory
    const formsDir = path.join(charPath, 'forms');
    if (!fs.existsSync(formsDir)) {
      return {
        valid: false,
        error: `Missing forms directory in ${charDir.name}`,
      };
    }

    const formDirs = fs
      .readdirSync(formsDir, { withFileTypes: true })
      .filter((dirent) => dirent.isDirectory());

    if (formDirs.length === 0) {
      return {
        valid: false,
        error: `No form directories found in ${charDir.name}`,
      };
    }

    for (const formDir of formDirs) {
      const formPath = path.join(formsDir, formDir.name);
      const formJsonPath = path.join(formPath, 'form.json');

      if (!fs.existsSync(formJsonPath)) {
        return {
          valid: false,
          error: `Missing form.json in ${charDir.name}/forms/${formDir.name}`,
        };
      }

      // Validate form.json
      try {
        const formContent = fs.readFileSync(formJsonPath, 'utf-8');
        const formData = JSON.parse(formContent);
        const formValidation = validateFormData(formData);
        if (!formValidation.valid) {
          return {
            valid: false,
            error: `Invalid form data in ${charDir.name}/forms/${formDir.name}: ${formValidation.error}`,
          };
        }
      } catch (error) {
        return {
          valid: false,
          error: `Failed to parse form.json in ${charDir.name}/forms/${formDir.name}: ${error}`,
        };
      }
    }
  }

  return { valid: true };
}

/**
 * Calculate SHA-256 checksum for a file
 */
export function calculateChecksum(filePath: string): string {
  const fileBuffer = fs.readFileSync(filePath);
  const hashSum = crypto.createHash('sha256');
  hashSum.update(fileBuffer);
  return hashSum.digest('hex');
}

/**
 * Verify checksums for all files in the ZIP
 */
export function verifyChecksums(
  extractedDir: string,
  checksums: Checksums
): {
  valid: boolean;
  error?: string;
} {
  for (const [relativePath, expectedChecksum] of Object.entries(checksums)) {
    const filePath = path.join(extractedDir, relativePath);

    if (!fs.existsSync(filePath)) {
      return {
        valid: false,
        error: `Missing file referenced in checksums: ${relativePath}`,
      };
    }

    const actualChecksum = calculateChecksum(filePath);
    if (actualChecksum !== expectedChecksum) {
      return {
        valid: false,
        error: `Checksum mismatch for ${relativePath}`,
      };
    }
  }

  return { valid: true };
}

/**
 * Check if file size is within limits
 */
export function validateFileSize(filePath: string): {
  valid: boolean;
  error?: string;
} {
  const stats = fs.statSync(filePath);

  if (stats.size > MAX_FILE_SIZE) {
    return {
      valid: false,
      error: `File size exceeds limit: ${filePath} (${stats.size} bytes > ${MAX_FILE_SIZE} bytes)`,
    };
  }

  return { valid: true };
}

/**
 * Check if total ZIP size is within limits
 */
export function validateZipSize(zipPath: string): {
  valid: boolean;
  error?: string;
} {
  const stats = fs.statSync(zipPath);

  if (stats.size > MAX_ZIP_SIZE) {
    return {
      valid: false,
      error: `ZIP file size exceeds limit: ${stats.size} bytes > ${MAX_ZIP_SIZE} bytes`,
    };
  }

  return { valid: true };
}

/**
 * Validate image file format
 */
export function validateImageFormat(filePath: string): {
  valid: boolean;
  error?: string;
} {
  const ext = path.extname(filePath).toLowerCase();
  const validExtensions = ['.jpg', '.jpeg', '.png', '.webp'];

  if (!validExtensions.includes(ext)) {
    return {
      valid: false,
      error: `Invalid image format: ${ext}. Supported formats: ${validExtensions.join(', ')}`,
    };
  }

  return { valid: true };
}

/**
 * Sanitize file path to prevent path traversal attacks
 */
export function sanitizePath(inputPath: string): string {
  // Remove any path traversal attempts
  const normalized = path.normalize(inputPath).replace(/^(\.\.(\/|\\|$))+/, '');
  return normalized;
}
