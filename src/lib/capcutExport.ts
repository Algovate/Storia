/**
 * CapCut Export Utility
 *
 * Generates CapCut-compatible draft_content.json for importing projects into CapCut/剪映.
 * Based on reverse-engineered CapCut draft format.
 */

import { PanelData as ExportPanelData } from '@/types/project';

// =============================================================================
// Types (Based on CapCut draft_content.json structure)
// =============================================================================

interface CapCutMaterial {
    id: string;
    type: 'video' | 'photo' | 'audio' | 'text';
    path: string;
    duration: number;
    width?: number;
    height?: number;
}

interface CapCutSegment {
    id: string;
    material_id: string;
    target_timerange: {
        start: number;
        duration: number;
    };
    source_timerange: {
        start: number;
        duration: number;
    };
    speed?: number;
    volume?: number;
    extra_material_refs?: string[];
}

interface CapCutTrack {
    id: string;
    type: 'video' | 'audio' | 'text';
    segments: CapCutSegment[];
    flag?: number;
}

interface CapCutDraftContent {
    id: string;
    name: string;
    type: 'draft_content';
    create_time: number;
    update_time: number;
    duration: number;
    materials: {
        videos: CapCutMaterial[];
        audios: CapCutMaterial[];
        texts: Array<{
            id: string;
            type: 'text';
            content: string;
            font_path?: string;
        }>;
    };
    tracks: CapCutTrack[];
    canvas_config?: {
        width: number;
        height: number;
        ratio: string;
    };
    platform?: 'all' | 'mobile' | 'desktop';
}

// =============================================================================
// Helpers
// =============================================================================

function generateId(): string {
    return Math.random().toString(36).substring(2, 15) +
        Math.random().toString(36).substring(2, 15);
}

function microsecondsFromSeconds(seconds: number): number {
    return Math.floor(seconds * 1_000_000);
}

// =============================================================================
// Main Export Function
// =============================================================================

export interface CapCutExportOptions {
    projectName: string;
    width?: number;
    height?: number;
    fps?: number;
}

/**
 * Generate CapCut-compatible draft_content.json from panels
 */
export function generateCapCutDraft(
    panels: ExportPanelData[],
    options: CapCutExportOptions
): string {
    const { projectName, width = 1920, height = 1080 } = options;
    const now = Date.now();

    // Calculate total duration
    let totalDuration = 0;
    panels.forEach(p => {
        totalDuration += (p.videoDuration || 5.0);
    });

    // Build materials for images/videos
    const videoMaterials: CapCutMaterial[] = [];
    const audioMaterials: CapCutMaterial[] = [];
    const textMaterials: Array<{ id: string; type: 'text'; content: string }> = [];

    // Build video track segments
    const videoSegments: CapCutSegment[] = [];
    let currentTime = 0;

    panels.forEach((panel) => {
        const duration = panel.videoDuration || 5.0;
        const durationMicro = microsecondsFromSeconds(duration);

        // Prefer video, then clean image, then regular image
        // Check for either mixed video or raw AI video
        const hasVideo = panel.videoUrl || panel.aiVideoUrl;

        const mediaPath = hasVideo
            ? `Resources/video/panel_${String(panel.order).padStart(3, '0')}.mp4`
            : `Resources/panels/${String(panel.order).padStart(3, '0')}.png`;

        const materialId = generateId();

        videoMaterials.push({
            id: materialId,
            type: hasVideo ? 'video' : 'photo',
            path: mediaPath,
            duration: durationMicro,
            width,
            height,
        });

        videoSegments.push({
            id: generateId(),
            material_id: materialId,
            target_timerange: {
                start: microsecondsFromSeconds(currentTime),
                duration: durationMicro,
            },
            source_timerange: {
                start: 0,
                duration: durationMicro,
            },
            speed: 1.0,
            volume: 0, // Mute video track to prevent conflict with separate audio track
        });

        currentTime += duration;
    });

    // Build audio track segments
    const audioSegments: CapCutSegment[] = [];
    currentTime = 0;

    panels.forEach((panel) => {
        const duration = panel.videoDuration || 5.0;
        const durationMicro = microsecondsFromSeconds(duration);

        if (panel.audioUrl) {
            const materialId = generateId();

            audioMaterials.push({
                id: materialId,
                type: 'audio',
                path: `Resources/audio/panel_${String(panel.order).padStart(3, '0')}.mp3`,
                duration: durationMicro,
            });

            audioSegments.push({
                id: generateId(),
                material_id: materialId,
                target_timerange: {
                    start: microsecondsFromSeconds(currentTime),
                    duration: durationMicro,
                },
                source_timerange: {
                    start: 0,
                    duration: durationMicro,
                },
                volume: 1.0,
            });
        }

        currentTime += duration;
    });

    // Build text track segments (subtitles)
    const textSegments: CapCutSegment[] = [];
    currentTime = 0;

    panels.forEach((panel) => {
        const duration = panel.videoDuration || 5.0;
        const durationMicro = microsecondsFromSeconds(duration);

        if (panel.dialogue) {
            const materialId = generateId();

            textMaterials.push({
                id: materialId,
                type: 'text',
                content: panel.dialogue,
            });

            textSegments.push({
                id: generateId(),
                material_id: materialId,
                target_timerange: {
                    start: microsecondsFromSeconds(currentTime),
                    duration: durationMicro,
                },
                source_timerange: {
                    start: 0,
                    duration: durationMicro,
                },
            });
        }

        currentTime += duration;
    });

    // Build tracks array
    const tracks: CapCutTrack[] = [
        {
            id: generateId(),
            type: 'video',
            segments: videoSegments,
            flag: 0,
        },
    ];

    if (audioSegments.length > 0) {
        tracks.push({
            id: generateId(),
            type: 'audio',
            segments: audioSegments,
        });
    }

    if (textSegments.length > 0) {
        tracks.push({
            id: generateId(),
            type: 'text',
            segments: textSegments,
        });
    }

    // Build the complete draft content
    const draftContent: CapCutDraftContent = {
        id: generateId(),
        name: projectName,
        type: 'draft_content',
        create_time: now,
        update_time: now,
        duration: microsecondsFromSeconds(totalDuration),
        materials: {
            videos: videoMaterials,
            audios: audioMaterials,
            texts: textMaterials,
        },
        tracks,
        canvas_config: {
            width,
            height,
            ratio: `${width}:${height}`,
        },
        platform: 'all',
    };

    return JSON.stringify(draftContent, null, 2);
}

/**
 * Generate draft_info.json (project metadata)
 */
export function generateCapCutDraftInfo(
    projectName: string,
    draftContentId: string
): string {
    const now = Date.now();

    const draftInfo = {
        draft_id: draftContentId,
        draft_name: projectName,
        draft_root_path: '',
        create_time: now,
        update_time: now,
        draft_materials: [],
        draft_removable_storage_device: '',
        draft_timeline_materials_size: 0,
        draft_materials_copied: false,
        tm_draft_cloud_completed: false,
        tm_draft_cloud_lastmodified: -1,
        tm_draft_cloud_capcut_synced: false,
    };

    return JSON.stringify(draftInfo, null, 2);
}
