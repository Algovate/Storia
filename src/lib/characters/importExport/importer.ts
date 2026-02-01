/**
 * Character Importer
 *
 * Imports characters from ZIP files with conflict resolution
 */

import path from 'path';
import fs from 'fs';
import prisma from '@/lib/infra/db';
import { saveImageToFile } from '@/lib/image/operations';
import type {
  CharacterImportData,
  CharacterImportResult,
  ImportResults,
  ConflictResolution,
  ProgressCallback,
} from './types';
import {
  extractCharacterZip,
  readMetadata,
  readChecksums,
  readCharacterData,
  getImagePath,
  cleanupExtractedFiles,
} from './zipStructure';
import {
  validateZipStructure,
  validateZipSize,
  verifyChecksums,
} from './validation';
import { logger } from '@/lib/infra/logger';

/**
 * Import characters to episode from ZIP file
 */
export async function importCharactersToEpisode(
  episodeId: string,
  zipFilePath: string,
  conflictResolution: 'skip' | 'rename' | 'replace' = 'rename',
  onProgress?: ProgressCallback
): Promise<ImportResults> {
  // Validate episode exists
  const episode = await prisma.episode.findUnique({
    where: { id: episodeId },
    select: { id: true },
  });

  if (!episode) {
    throw new Error(`Episode not found: ${episodeId}`);
  }

  // Validate ZIP size
  const sizeValidation = validateZipSize(zipFilePath);
  if (!sizeValidation.valid) {
    throw new Error(sizeValidation.error);
  }

  // Extract ZIP
  const extractDir = path.join(
    process.cwd(),
    'public',
    'temp_import',
    `episode_${episodeId}_${Date.now()}`
  );

  try {
    if (onProgress) onProgress(0, 'Extracting ZIP file');
    await extractCharacterZip(zipFilePath, extractDir, (progress, message) => {
      if (onProgress) onProgress(Math.floor(progress * 0.2), message); // 0-20%
    });

    // Validate ZIP structure
    if (onProgress) onProgress(20, 'Validating ZIP structure');
    const structureValidation = validateZipStructure(extractDir);
    if (!structureValidation.valid) {
      throw new Error(structureValidation.error);
    }

    // Read and verify checksums
    if (onProgress) onProgress(25, 'Verifying file integrity');
    const checksums = readChecksums(extractDir);
    if (Object.keys(checksums).length > 0) {
      const checksumValidation = verifyChecksums(extractDir, checksums);
      if (!checksumValidation.valid) {
        throw new Error(checksumValidation.error);
      }
    }

    // Read metadata
    const metadata = readMetadata(extractDir);
    if (onProgress) onProgress(30, `Importing ${metadata.characterCount} characters`);

    // Read character data
    const characters = readCharacterData(extractDir);

    // Get existing characters for conflict detection
    const existingCharacters = await prisma.character.findMany({
      where: { episodeId },
      select: { id: true, name: true },
    });

    // Import characters
    const results = await importCharacters(
      episodeId,
      characters,
      existingCharacters,
      extractDir,
      conflictResolution,
      (progress, message) => {
        if (onProgress) {
          // Map 30-100% progress
          onProgress(30 + Math.floor(progress * 0.7), message);
        }
      }
    );

    return results;
  } finally {
    // Cleanup
    cleanupExtractedFiles(extractDir);
  }
}

/**
 * Import characters to series from ZIP file
 */
export async function importCharactersToSeries(
  seriesId: string,
  zipFilePath: string,
  conflictResolution: 'skip' | 'rename' | 'replace' = 'rename',
  onProgress?: ProgressCallback
): Promise<ImportResults> {
  // Validate series exists
  const series = await prisma.series.findUnique({
    where: { id: seriesId },
    select: { id: true },
  });

  if (!series) {
    throw new Error(`Series not found: ${seriesId}`);
  }

  // Validate ZIP size
  const sizeValidation = validateZipSize(zipFilePath);
  if (!sizeValidation.valid) {
    throw new Error(sizeValidation.error);
  }

  // Extract ZIP
  const extractDir = path.join(
    process.cwd(),
    'public',
    'temp_import',
    `series_${seriesId}_${Date.now()}`
  );

  try {
    if (onProgress) onProgress(0, 'Extracting ZIP file');
    await extractCharacterZip(zipFilePath, extractDir, (progress, message) => {
      if (onProgress) onProgress(Math.floor(progress * 0.2), message); // 0-20%
    });

    // Validate ZIP structure
    if (onProgress) onProgress(20, 'Validating ZIP structure');
    const structureValidation = validateZipStructure(extractDir);
    if (!structureValidation.valid) {
      throw new Error(structureValidation.error);
    }

    // Read and verify checksums
    if (onProgress) onProgress(25, 'Verifying file integrity');
    const checksums = readChecksums(extractDir);
    if (Object.keys(checksums).length > 0) {
      const checksumValidation = verifyChecksums(extractDir, checksums);
      if (!checksumValidation.valid) {
        throw new Error(checksumValidation.error);
      }
    }

    // Read metadata
    const metadata = readMetadata(extractDir);
    if (onProgress) onProgress(30, `Importing ${metadata.characterCount} characters`);

    // Read character data
    const characters = readCharacterData(extractDir);

    // Get existing series characters for conflict detection
    const existingCharacters = await prisma.seriesCharacter.findMany({
      where: { seriesId },
      select: { id: true, name: true },
    });

    // Import characters to series
    const results = await importSeriesCharacters(
      seriesId,
      characters,
      existingCharacters,
      extractDir,
      conflictResolution,
      (progress, message) => {
        if (onProgress) {
          // Map 30-100% progress
          onProgress(30 + Math.floor(progress * 0.7), message);
        }
      }
    );

    return results;
  } finally {
    // Cleanup
    cleanupExtractedFiles(extractDir);
  }
}

/**
 * Import characters to episode
 */
async function importCharacters(
  episodeId: string,
  characters: ReturnType<typeof readCharacterData>,
  existingCharacters: Array<{ id: string; name: string }>,
  extractDir: string,
  conflictResolution: 'skip' | 'rename' | 'replace',
  onProgress?: ProgressCallback
): Promise<ImportResults> {
  const results: ImportResults = {
    imported: [],
    skipped: [],
    errors: [],
    message: '',
  };

  for (let i = 0; i < characters.length; i++) {
    const charData = characters[i];
    const progress = Math.floor((i / characters.length) * 100);

    try {
      if (onProgress) {
        onProgress(progress, `Importing ${charData.character.name}`);
      }

      // Check for conflicts
      const resolution = resolveCharacterConflict(
        charData.character.name,
        existingCharacters,
        conflictResolution
      );

      if (resolution.action === 'skip') {
        results.skipped.push({
          originalName: charData.character.name,
          status: 'skipped',
        });
        continue;
      }

      // Handle replace
      if (resolution.replaceId) {
        await prisma.character.delete({
          where: { id: resolution.replaceId },
        });
        // Remove from existing list
        existingCharacters = existingCharacters.filter((c) => c.id !== resolution.replaceId);
      }

      // Upload reference images
      const uploadedImages = await uploadReferenceImages(charData, extractDir);

      // Create character with forms in transaction
      const newCharacter = await prisma.$transaction(async (tx: any) => {
        // Create character
        const character = await tx.character.create({
          data: {
            episodeId,
            name: resolution.newName || charData.character.name,
            description: charData.character.description,
            appearance: charData.character.appearance,
            clothing: charData.character.clothing,
            colors: charData.character.colors,
            personality: charData.character.personality,
            gender: charData.character.gender,
            ageRange: charData.character.ageRange,
            profession: charData.character.profession,
            storyRole: charData.character.storyRole,
            background: charData.character.background,
            voiceConfig: charData.character.voiceConfig
              ? JSON.stringify(charData.character.voiceConfig)
              : null,
            isMain: charData.character.isMain,
          },
        });

        // Create forms
        const forms = [];
        for (const formData of charData.forms) {
          const form = await tx.characterForm.create({
            data: {
              characterId: character.id,
              name: formData.data.name,
              description: formData.data.description,
              appearance: formData.data.appearance,
              clothing: formData.data.clothing,
              colors: formData.data.colors,
              order: formData.data.order,
              threeViewImageUrl: uploadedImages.get(`${formData.id}_three_view`) || null,
              faceSheetImageUrl: uploadedImages.get(`${formData.id}_face_sheet`) || null,
              itemDesignImageUrl: uploadedImages.get(`${formData.id}_item_design`) || null,
              actionPoseImageUrl: uploadedImages.get(`${formData.id}_action_pose`) || null,
              outfitDesignImageUrl: uploadedImages.get(`${formData.id}_outfit_design`) || null,
            },
          });
          forms.push(form);
        }

        // Link default form
        const defaultFormName = charData.character.defaultFormName;
        const defaultForm = forms.find((f) => f.name === defaultFormName) || forms[0];

        if (defaultForm) {
          await tx.character.update({
            where: { id: character.id },
            data: { defaultFormId: defaultForm.id },
          });
        }

        return character;
      });

      // Add to existing list to prevent future conflicts
      existingCharacters.push({
        id: newCharacter.id,
        name: newCharacter.name,
      });

      results.imported.push({
        originalName: charData.character.name,
        importedName: resolution.newName || charData.character.name,
        status: 'imported',
        characterId: newCharacter.id,
      });
    } catch (error) {
      logger.error('[Character Import] Failed to import character', {
        characterName: charData.character.name,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      results.errors.push({
        originalName: charData.character.name,
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  // Generate message
  const total = characters.length;
  const imported = results.imported.length;
  const skipped = results.skipped.length;
  const errors = results.errors.length;

  if (imported === total) {
    results.message = `Successfully imported all ${total} characters`;
  } else if (imported > 0) {
    results.message = `Imported ${imported}/${total} characters (${skipped} skipped, ${errors} errors)`;
  } else {
    results.message = `Failed to import characters (${skipped} skipped, ${errors} errors)`;
  }

  return results;
}

/**
 * Import characters to series
 */
async function importSeriesCharacters(
  seriesId: string,
  characters: ReturnType<typeof readCharacterData>,
  existingCharacters: Array<{ id: string; name: string }>,
  extractDir: string,
  conflictResolution: 'skip' | 'rename' | 'replace',
  onProgress?: ProgressCallback
): Promise<ImportResults> {
  const results: ImportResults = {
    imported: [],
    skipped: [],
    errors: [],
    message: '',
  };

  for (let i = 0; i < characters.length; i++) {
    const charData = characters[i];
    const progress = Math.floor((i / characters.length) * 100);

    try {
      if (onProgress) {
        onProgress(progress, `Importing ${charData.character.name}`);
      }

      // Check for conflicts
      const resolution = resolveCharacterConflict(
        charData.character.name,
        existingCharacters,
        conflictResolution
      );

      if (resolution.action === 'skip') {
        results.skipped.push({
          originalName: charData.character.name,
          status: 'skipped',
        });
        continue;
      }

      // Handle replace
      if (resolution.replaceId) {
        await prisma.seriesCharacter.delete({
          where: { id: resolution.replaceId },
        });
        existingCharacters = existingCharacters.filter((c) => c.id !== resolution.replaceId);
      }

      // Upload reference images
      const uploadedImages = await uploadReferenceImages(charData, extractDir);

      // Create series character (no forms support in SeriesCharacter)
      const newCharacter = await prisma.seriesCharacter.create({
        data: {
          seriesId,
          name: resolution.newName || charData.character.name,
          description: charData.character.description,
          appearance: charData.character.appearance || '',
          clothing: charData.character.clothing || '',
          colors: charData.character.colors || '',
          personality: charData.character.personality,
          gender: charData.character.gender,
          ageRange: charData.character.ageRange,
          profession: charData.character.profession,
          storyRole: charData.character.storyRole,
          background: charData.character.background,
          voiceConfig: charData.character.voiceConfig
            ? JSON.stringify(charData.character.voiceConfig)
            : null,
          // Use the first form's three view image as the character image
          imageUrl: uploadedImages.get(`${charData.forms[0]?.id}_three_view`) || null,
        },
      });

      existingCharacters.push({
        id: newCharacter.id,
        name: newCharacter.name,
      });

      results.imported.push({
        originalName: charData.character.name,
        importedName: resolution.newName || charData.character.name,
        status: 'imported',
        characterId: newCharacter.id,
      });
    } catch (error) {
      logger.error('[Character Import] Failed to import series character', {
        characterName: charData.character.name,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      results.errors.push({
        originalName: charData.character.name,
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  // Generate message
  const total = characters.length;
  const imported = results.imported.length;
  const skipped = results.skipped.length;
  const errors = results.errors.length;

  if (imported === total) {
    results.message = `Successfully imported all ${total} characters`;
  } else if (imported > 0) {
    results.message = `Imported ${imported}/${total} characters (${skipped} skipped, ${errors} errors)`;
  } else {
    results.message = `Failed to import characters (${skipped} skipped, ${errors} errors)`;
  }

  return results;
}

/**
 * Resolve character name conflict
 */
function resolveCharacterConflict(
  importName: string,
  existingCharacters: Array<{ id: string; name: string }>,
  strategy: 'skip' | 'rename' | 'replace'
): ConflictResolution {
  const conflict = existingCharacters.find((c) => c.name === importName);

  if (!conflict) {
    return { action: 'import' };
  }

  switch (strategy) {
    case 'skip':
      return { action: 'skip' };

    case 'rename': {
      // Generate unique name: "角色名 (2)", "角色名 (3)", ...
      let counter = 2;
      let newName = `${importName} (${counter})`;
      while (existingCharacters.some((c) => c.name === newName)) {
        counter++;
        newName = `${importName} (${counter})`;
      }
      return { action: 'import', newName };
    }

    case 'replace':
      return { action: 'import', replaceId: conflict.id };
  }
}

/**
 * Upload reference images from extracted ZIP
 */
async function uploadReferenceImages(
  characterData: ReturnType<typeof readCharacterData>[0],
  extractedDir: string
): Promise<Map<string, string>> {
  const uploadedUrls = new Map<string, string>();

  for (const form of characterData.forms) {
    const imageTypes = [
      'three_view',
      'face_sheet',
      'item_design',
      'action_pose',
      'outfit_design',
    ];

    for (const imageType of imageTypes) {
      const imagePath = getImagePath(extractedDir, characterData.id, form.id, imageType);

      if (imagePath && fs.existsSync(imagePath)) {
        try {
          // Read image file
          const imageBuffer = fs.readFileSync(imagePath);
          const base64Data = imageBuffer.toString('base64');

          // Save to public/images
          const timestamp = Date.now();
          const ext = path.extname(imagePath);
          const filename = `char_import_${characterData.id}_${form.id}_${imageType}_${timestamp}${ext}`;
          const publicUrl = await saveImageToFile(base64Data, filename, 'public/images');

          uploadedUrls.set(`${form.id}_${imageType}`, publicUrl);
        } catch (error) {
          logger.warn('[Character Import] Failed to upload image', {
            characterName: characterData.character.name,
            formName: form.data.name,
            imageType,
            error: error instanceof Error ? error.message : 'Unknown error',
          });
        }
      }
    }
  }

  return uploadedUrls;
}
