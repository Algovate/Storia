/**
 * Character Import/Export ZIP Structure
 *
 * Functions to create and extract ZIP files for character import/export
 */

import archiver from 'archiver';
import fs from 'fs';
import path from 'path';
// @ts-expect-error - unzipper types may not be available
import { Extract } from 'unzipper';
import type {
  ExportMetadata,
  CharacterExportData,
  CharacterFormExportData,
  Checksums,
  ProgressCallback,
} from './types';
import { calculateChecksum, sanitizePath } from './validation';
import { logger } from '@/lib/infra/logger';

/**
 * Create a character export ZIP file
 */
export async function createCharacterZip(options: {
  characters: Array<{
    id: string;
    data: CharacterExportData;
    forms: Array<{
      id: string;
      data: CharacterFormExportData;
      images: Map<string, string>; // imageType -> file path
    }>;
  }>;
  metadata: ExportMetadata;
  outputPath: string;
  onProgress?: ProgressCallback;
}): Promise<void> {
  const { characters, metadata, outputPath, onProgress } = options;

  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(outputPath);
    output.setMaxListeners(0);
    const archive = archiver('zip', { zlib: { level: 9 } });

    output.on('close', () => {
      logger.info('[Character Export] ZIP created', {
        size: archive.pointer(),
        characterCount: characters.length,
      });
      resolve();
    });

    archive.on('error', (err) => reject(err));
    archive.pipe(output);

    // Calculate total steps for progress tracking
    let totalImages = 0;
    characters.forEach((char) => {
      char.forms.forEach((form) => {
        totalImages += form.images.size;
      });
    });
    const totalSteps = 1 + characters.length + totalImages + 1; // metadata + characters + images + checksums
    let completedSteps = 0;

    const updateProgress = (message?: string) => {
      completedSteps++;
      if (onProgress) {
        const progress = Math.min(100, Math.floor((completedSteps / totalSteps) * 100));
        onProgress(progress, message);
      }
    };

    try {
      // 1. Add metadata.json
      archive.append(JSON.stringify(metadata, null, 2), { name: 'metadata.json' });
      updateProgress('Added metadata');

      // 2. Add characters
      const checksums: Checksums = {};

      for (const character of characters) {
        const charDir = `characters/${character.id}`;

        // Add character.json
        const charJsonPath = `${charDir}/character.json`;
        archive.append(JSON.stringify(character.data, null, 2), { name: charJsonPath });
        updateProgress(`Added character: ${character.data.name}`);

        // Add forms
        for (const form of character.forms) {
          const formDir = `${charDir}/forms/${form.id}`;

          // Add form.json
          const formJsonPath = `${formDir}/form.json`;
          archive.append(JSON.stringify(form.data, null, 2), { name: formJsonPath });

          // Add reference images
          for (const [imageType, imagePath] of form.images.entries()) {
            if (!fs.existsSync(imagePath)) {
              logger.warn('[Character Export] Image not found', { imagePath });
              continue;
            }

            const ext = path.extname(imagePath);
            const imageFileName = `${imageType}${ext}`;
            const archivePath = `${formDir}/${imageFileName}`;

            // Add file to archive
            archive.file(imagePath, { name: archivePath });

            // Calculate checksum
            checksums[archivePath] = calculateChecksum(imagePath);

            updateProgress(`Added image: ${imageFileName}`);
          }
        }
      }

      // 3. Add checksums.json
      archive.append(JSON.stringify(checksums, null, 2), { name: 'checksums.json' });
      updateProgress('Added checksums');

      // Finalize the archive
      archive.finalize();
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * Extract a character import ZIP file
 */
export async function extractCharacterZip(
  zipPath: string,
  extractDir: string,
  onProgress?: ProgressCallback
): Promise<void> {
  return new Promise((resolve, reject) => {
    // Create extract directory
    if (!fs.existsSync(extractDir)) {
      fs.mkdirSync(extractDir, { recursive: true });
    }

    let extractedFiles = 0;
    const updateProgress = () => {
      extractedFiles++;
      if (onProgress && extractedFiles % 5 === 0) {
        // Update every 5 files to avoid too many updates
        onProgress(50, `Extracted ${extractedFiles} files`); // First half of progress
      }
    };

    fs.createReadStream(zipPath)
      .pipe(Extract({ path: extractDir }))
      .on('entry', (entry: any) => {
        // Sanitize path to prevent path traversal
        const sanitized = sanitizePath(entry.path);
        if (sanitized !== entry.path) {
          logger.warn('[Character Import] Blocked path traversal attempt', {
            originalPath: entry.path,
            sanitizedPath: sanitized,
          });
          entry.autodrain();
          return;
        }
        updateProgress();
      })
      .on('close', () => {
        if (onProgress) {
          onProgress(100, 'Extraction complete');
        }
        resolve();
      })
      .on('error', reject);
  });
}

/**
 * Read and parse metadata.json from extracted ZIP
 */
export function readMetadata(extractedDir: string): ExportMetadata {
  const metadataPath = path.join(extractedDir, 'metadata.json');
  const content = fs.readFileSync(metadataPath, 'utf-8');
  return JSON.parse(content);
}

/**
 * Read and parse checksums.json from extracted ZIP
 */
export function readChecksums(extractedDir: string): Checksums {
  const checksumsPath = path.join(extractedDir, 'checksums.json');
  if (!fs.existsSync(checksumsPath)) {
    return {};
  }
  const content = fs.readFileSync(checksumsPath, 'utf-8');
  return JSON.parse(content);
}

/**
 * Read all character data from extracted ZIP
 */
export function readCharacterData(extractedDir: string): Array<{
  id: string;
  character: CharacterExportData;
  forms: Array<{
    id: string;
    data: CharacterFormExportData;
  }>;
}> {
  const charactersDir = path.join(extractedDir, 'characters');
  const characterDirs = fs
    .readdirSync(charactersDir, { withFileTypes: true })
    .filter((dirent) => dirent.isDirectory());

  const characters = [];

  for (const charDir of characterDirs) {
    const charId = charDir.name;
    const charPath = path.join(charactersDir, charId);

    // Read character.json
    const charJsonPath = path.join(charPath, 'character.json');
    const charContent = fs.readFileSync(charJsonPath, 'utf-8');
    const character: CharacterExportData = JSON.parse(charContent);

    // Read forms
    const formsDir = path.join(charPath, 'forms');
    const formDirs = fs
      .readdirSync(formsDir, { withFileTypes: true })
      .filter((dirent) => dirent.isDirectory());

    const forms = [];

    for (const formDir of formDirs) {
      const formId = formDir.name;
      const formPath = path.join(formsDir, formId);

      // Read form.json
      const formJsonPath = path.join(formPath, 'form.json');
      const formContent = fs.readFileSync(formJsonPath, 'utf-8');
      const formData: CharacterFormExportData = JSON.parse(formContent);

      forms.push({
        id: formId,
        data: formData,
      });
    }

    // Sort forms by order
    forms.sort((a, b) => a.data.order - b.data.order);

    characters.push({
      id: charId,
      character,
      forms,
    });
  }

  return characters;
}

/**
 * Get reference image path from extracted ZIP
 */
export function getImagePath(
  extractedDir: string,
  characterId: string,
  formId: string,
  imageType: string
): string | null {
  const formDir = path.join(extractedDir, 'characters', characterId, 'forms', formId);

  if (!fs.existsSync(formDir)) {
    return null;
  }

  // Check for common image extensions
  const extensions = ['.jpg', '.jpeg', '.png', '.webp'];
  for (const ext of extensions) {
    const imagePath = path.join(formDir, `${imageType}${ext}`);
    if (fs.existsSync(imagePath)) {
      return imagePath;
    }
  }

  return null;
}

/**
 * Clean up temporary extraction directory
 */
export function cleanupExtractedFiles(extractedDir: string): void {
  if (fs.existsSync(extractedDir)) {
    fs.rmSync(extractedDir, { recursive: true, force: true });
    logger.info('[Character Import] Cleaned up temporary files', { extractedDir });
  }
}
