/**
 * Character Exporter
 *
 * Exports characters with all forms and reference images to a structured format
 */

import path from 'path';
import fs from 'fs';
import prisma from '@/lib/infra/db';
import type {
  ExportMetadata,
  CharacterExportData,
  CharacterFormExportData,
  VoiceConfig,
  ProgressCallback,
} from './types';
import { createCharacterZip } from './zipStructure';
import { downloadFile } from '@/lib/infra/utils/fileUtils';
import { logger } from '@/lib/infra/logger';

/**
 * Export episode characters to ZIP file
 */
export async function exportEpisodeCharacters(
  episodeId: string,
  characterIds: string[] | undefined,
  outputPath: string,
  onProgress?: ProgressCallback
): Promise<void> {
  // Fetch episode
  const episode = await prisma.episode.findUnique({
    where: { id: episodeId },
    select: { id: true, name: true },
  });

  if (!episode) {
    throw new Error(`Episode not found: ${episodeId}`);
  }

  // Fetch characters with forms
  const characters = await prisma.character.findMany({
    where: {
      episodeId,
      ...(characterIds && characterIds.length > 0 ? { id: { in: characterIds } } : {}),
    },
    include: {
      forms: {
        orderBy: [{ order: 'asc' }, { name: 'asc' }],
      },
      defaultForm: true,
    },
  });

  if (characters.length === 0) {
    throw new Error('No characters found to export');
  }

  // Create export data
  const exportData = await prepareExportData(characters, onProgress);

  // Create metadata
  const metadata: ExportMetadata = {
    version: '1.0.0',
    exportType: 'character',
    exportDate: new Date().toISOString(),
    source: {
      type: 'episode',
      id: episode.id,
      name: episode.name,
    },
    characterCount: characters.length,
    totalForms: exportData.reduce((sum, char) => sum + char.forms.length, 0),
    totalImages: exportData.reduce(
      (sum, char) =>
        sum + char.forms.reduce((formSum, form) => formSum + form.images.size, 0),
      0
    ),
  };

  // Create ZIP
  await createCharacterZip({
    characters: exportData,
    metadata,
    outputPath,
    onProgress,
  });
}

/**
 * Export series characters to ZIP file
 */
export async function exportSeriesCharacters(
  seriesId: string,
  characterIds: string[] | undefined,
  outputPath: string,
  onProgress?: ProgressCallback
): Promise<void> {
  // Fetch series
  const series = await prisma.series.findUnique({
    where: { id: seriesId },
    select: { id: true, name: true },
  });

  if (!series) {
    throw new Error(`Series not found: ${seriesId}`);
  }

  // Fetch series characters
  const seriesCharacters = await prisma.seriesCharacter.findMany({
    where: {
      seriesId,
      ...(characterIds && characterIds.length > 0 ? { id: { in: characterIds } } : {}),
    },
  });

  if (seriesCharacters.length === 0) {
    throw new Error('No series characters found to export');
  }

  // Convert SeriesCharacter to Character format for export
  // Note: SeriesCharacter doesn't have forms, so we create a single default form
  const characters = seriesCharacters.map((sc: any) => ({
    id: sc.id,
    episodeId: '', // Not applicable for series
    name: sc.name,
    description: sc.description,
    appearance: sc.appearance,
    clothing: sc.clothing,
    colors: sc.colors,
    personality: sc.personality,
    isMain: false, // SeriesCharacter doesn't have isMain
    gender: sc.gender,
    ageRange: sc.ageRange,
    profession: sc.profession,
    storyRole: sc.storyRole,
    background: sc.background,
    voiceConfig: sc.voiceConfig,
    createdAt: sc.createdAt,
    updatedAt: sc.updatedAt,
    lastSyncedAt: null,
    lastSyncDirection: null,
    seriesCharacterId: null,
    defaultFormId: null,
    // Create a single default form from the character's attributes
    forms: [
      {
        id: `${sc.id}_default`,
        characterId: sc.id,
        name: 'default',
        description: null,
        appearance: sc.appearance,
        clothing: sc.clothing,
        colors: sc.colors,
        threeViewImageUrl: sc.imageUrl,
        faceSheetImageUrl: null,
        itemDesignImageUrl: null,
        actionPoseImageUrl: null,
        outfitDesignImageUrl: null,
        order: 0,
        createdAt: sc.createdAt,
        updatedAt: sc.updatedAt,
      },
    ],
    defaultForm: {
      id: `${sc.id}_default`,
      characterId: sc.id,
      name: 'default',
      description: null,
      appearance: sc.appearance,
      clothing: sc.clothing,
      colors: sc.colors,
      threeViewImageUrl: sc.imageUrl,
      faceSheetImageUrl: null,
      itemDesignImageUrl: null,
      actionPoseImageUrl: null,
      outfitDesignImageUrl: null,
      order: 0,
      createdAt: sc.createdAt,
      updatedAt: sc.updatedAt,
    },
  }));

  // Create export data
  const exportData = await prepareExportData(characters as any, onProgress);

  // Create metadata
  const metadata: ExportMetadata = {
    version: '1.0.0',
    exportType: 'character',
    exportDate: new Date().toISOString(),
    source: {
      type: 'series',
      id: series.id,
      name: series.name,
    },
    characterCount: characters.length,
    totalForms: exportData.reduce((sum, char) => sum + char.forms.length, 0),
    totalImages: exportData.reduce(
      (sum, char) =>
        sum + char.forms.reduce((formSum, form) => formSum + form.images.size, 0),
      0
    ),
  };

  // Create ZIP
  await createCharacterZip({
    characters: exportData,
    metadata,
    outputPath,
    onProgress,
  });
}

/**
 * Prepare export data by downloading images and structuring data
 */
async function prepareExportData(
  characters: Array<{
    id: string;
    name: string;
    description: string | null;
    appearance: string;
    clothing: string;
    colors: string;
    personality: string | null;
    isMain: boolean;
    gender: string | null;
    ageRange: string | null;
    profession: string | null;
    storyRole: string | null;
    background: string | null;
    voiceConfig: string | null;
    defaultForm: {
      name: string;
    } | null;
    forms: Array<{
      id: string;
      name: string;
      description: string | null;
      appearance: string;
      clothing: string;
      colors: string;
      order: number;
      threeViewImageUrl: string | null;
      faceSheetImageUrl: string | null;
      itemDesignImageUrl: string | null;
      actionPoseImageUrl: string | null;
      outfitDesignImageUrl: string | null;
    }>;
  }>,
  onProgress?: ProgressCallback
): Promise<
  Array<{
    id: string;
    data: CharacterExportData;
    forms: Array<{
      id: string;
      data: CharacterFormExportData;
      images: Map<string, string>;
    }>;
  }>
> {
  const tempDir = path.join(process.cwd(), 'public', 'temp_export');
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
  }

  const exportData = [];

  for (const character of characters) {
    // Parse voice config
    let voiceConfig: VoiceConfig | null = null;
    if (character.voiceConfig) {
      try {
        voiceConfig = JSON.parse(character.voiceConfig);
      } catch (error) {
        logger.warn('[Character Export] Failed to parse voice config', {
          characterName: character.name,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    // Create character export data
    const characterData: CharacterExportData = {
      name: character.name,
      description: character.description,
      appearance: character.appearance,
      clothing: character.clothing,
      colors: character.colors,
      personality: character.personality,
      gender: character.gender as any,
      ageRange: character.ageRange as any,
      profession: character.profession,
      storyRole: character.storyRole as any,
      background: character.background,
      voiceConfig,
      isMain: character.isMain,
      defaultFormName: character.defaultForm?.name || null,
      formsCount: character.forms.length,
    };

    // Process forms
    const forms = [];
    for (const form of character.forms) {
      // Download reference images
      const images = new Map<string, string>();
      const imageTypes = [
        { key: 'three_view', url: form.threeViewImageUrl },
        { key: 'face_sheet', url: form.faceSheetImageUrl },
        { key: 'item_design', url: form.itemDesignImageUrl },
        { key: 'action_pose', url: form.actionPoseImageUrl },
        { key: 'outfit_design', url: form.outfitDesignImageUrl },
      ];

      for (const { key, url } of imageTypes) {
        if (url) {
          try {
            const imagePath = await downloadImageForExport(url, tempDir, character.id, form.id, key);
            if (imagePath) {
              images.set(key, imagePath);
            }
          } catch (error) {
            logger.warn('[Character Export] Failed to download image', {
              characterName: character.name,
              formName: form.name,
              imageType: key,
              error: error instanceof Error ? error.message : 'Unknown error',
            });
          }
        }
      }

      // Create form export data
      const formData: CharacterFormExportData = {
        name: form.name,
        description: form.description,
        appearance: form.appearance,
        clothing: form.clothing,
        colors: form.colors,
        order: form.order,
        referenceImages: {
          threeView: images.has('three_view') ? `three_view${path.extname(images.get('three_view')!)}` : null,
          faceSheet: images.has('face_sheet') ? `face_sheet${path.extname(images.get('face_sheet')!)}` : null,
          itemDesign: images.has('item_design') ? `item_design${path.extname(images.get('item_design')!)}` : null,
          actionPose: images.has('action_pose') ? `action_pose${path.extname(images.get('action_pose')!)}` : null,
          outfitDesign: images.has('outfit_design') ? `outfit_design${path.extname(images.get('outfit_design')!)}` : null,
        },
      };

      forms.push({
        id: form.id,
        data: formData,
        images,
      });
    }

    exportData.push({
      id: character.id,
      data: characterData,
      forms,
    });
  }

  return exportData;
}

/**
 * Download image for export
 */
async function downloadImageForExport(
  url: string,
  tempDir: string,
  characterId: string,
  formId: string,
  imageType: string
): Promise<string | null> {
  // Handle local files
  if (url.startsWith('/')) {
    const localPath = path.join(process.cwd(), 'public', url);
    if (fs.existsSync(localPath)) {
      return localPath;
    }
  }

  // Download remote files
  const ext = path.extname(url) || '.jpg';
  const filename = `${characterId}_${formId}_${imageType}${ext}`;
  const outputPath = path.join(tempDir, filename);

  await downloadFile(url, outputPath);
  return outputPath;
}
