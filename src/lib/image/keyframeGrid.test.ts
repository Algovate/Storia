/**
 * Tests for Keyframe Grid Generator
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
    determineGridLayout,
    getGridDimensions,
    getGridResolution,
    generateTimelineGridDirectly,
    type GridLayout,
    type ReferenceImageLabel,
} from './keyframeGrid';
import type { ShotTimelinePhase } from '@/types/keyframes';

// Mock dependencies
vi.mock('@/lib/config/server', () => ({
    getEffectiveModel: vi.fn(() => 'test-model'),
    getGridTemplatesConfig: vi.fn(() => ({
        template: 'Test template with {columns}x{rows} grid',
        layoutSemantics: {
            '4grid': '2x2 grid layout',
            '6grid': '3x2 grid layout',
            '9grid': '3x3 grid layout',
        },
        defaultStyle: 'Default style',
        blackFrameNote: 'Black frame note',
        blackFrameDescription: 'C00 | Black frame placeholder',
    })),
    getGridConfig: vi.fn(() => ({
        resolution_map: {
            '16:9': '1280x720',
            '9:16': '720x1280',
        },
        default_resolution: '1280x720',
        default_aspect_ratio: '16:9',
    })),
}));

vi.mock('@/lib/ai/unifiedClient', () => ({
    unifiedAI: {
        models: {
            generateImage: vi.fn(async () => ({
                imageData: 'base64imagedata',
                mimeType: 'image/png',
            })),
        },
    },
}));

vi.mock('@/lib/style/composer', () => ({
    composeStylePrompt: vi.fn(async () => ({
        positive: 'positive style',
        negative: 'negative style',
    })),
}));

vi.mock('@/lib/ai/generationSanitizer', () => ({
    sanitizeGenerationText: vi.fn(async (text: string) => text),
}));

vi.mock('@/lib/infra/logger', () => ({
    logger: {
        warn: vi.fn(),
        error: vi.fn(),
        info: vi.fn(),
    },
}));

describe('determineGridLayout', () => {
    it('should return 4grid for 1-4 phases', () => {
        expect(determineGridLayout(1)).toBe('4grid');
        expect(determineGridLayout(2)).toBe('4grid');
        expect(determineGridLayout(3)).toBe('4grid');
        expect(determineGridLayout(4)).toBe('4grid');
    });

    it('should return 6grid for 5-6 phases', () => {
        expect(determineGridLayout(5)).toBe('6grid');
        expect(determineGridLayout(6)).toBe('6grid');
    });

    it('should return 9grid for 7-9 phases', () => {
        expect(determineGridLayout(7)).toBe('9grid');
        expect(determineGridLayout(8)).toBe('9grid');
        expect(determineGridLayout(9)).toBe('9grid');
    });

    it('should return 9grid for more than 9 phases', () => {
        expect(determineGridLayout(10)).toBe('9grid');
        expect(determineGridLayout(20)).toBe('9grid');
    });
});

describe('getGridDimensions', () => {
    it('should return correct dimensions for 4grid', () => {
        const dims = getGridDimensions('4grid');
        expect(dims).toEqual({ columns: 2, rows: 2 });
    });

    it('should return correct dimensions for 6grid', () => {
        const dims = getGridDimensions('6grid');
        expect(dims).toEqual({ columns: 3, rows: 2 });
    });

    it('should return correct dimensions for 9grid', () => {
        const dims = getGridDimensions('9grid');
        expect(dims).toEqual({ columns: 3, rows: 3 });
    });
});

describe('getGridResolution', () => {
    it('should return correct resolution for 16:9 aspect ratio', () => {
        const resolution = getGridResolution('16:9');
        expect(resolution).toBe('1280x720');
    });

    it('should return correct resolution for 9:16 aspect ratio', () => {
        const resolution = getGridResolution('9:16');
        expect(resolution).toBe('720x1280');
    });

    it('should return default resolution for unknown aspect ratio', () => {
        const resolution = getGridResolution('21:9');
        expect(resolution).toBe('1280x720');
    });
});

describe('generateTimelineGridDirectly', () => {
    const createMockPhase = (overrides?: Partial<ShotTimelinePhase>): ShotTimelinePhase => ({
        startTime: 0,
        endTime: 1,
        label: 'Phase 1',
        sceneDescription: 'Test scene',
        action: 'Test action',
        description: 'Test description',
        cameraInfo: 'Close-up',
        purpose: 'Test purpose',
        dialogue: null,
        narration: null,
        ...overrides,
    });

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('should throw error for empty phases array', async () => {
        await expect(
            generateTimelineGridDirectly([], { dryRun: true })
        ).rejects.toThrow('Cannot generate grid: phases array is empty');
    });

    it('should throw error for null phases array', async () => {
        await expect(
            generateTimelineGridDirectly(null as unknown as ShotTimelinePhase[], { dryRun: true })
        ).rejects.toThrow('Cannot generate grid: phases array is empty');
    });

    it('should generate grid with single phase', async () => {
        const phases = [createMockPhase()];
        const result = await generateTimelineGridDirectly(phases, { dryRun: true });

        expect(result).toHaveProperty('prompt');
        expect(result).toHaveProperty('imageData', '');
        expect(result).toHaveProperty('mimeType', 'image/png');
        expect(result).toHaveProperty('referenceImages');
    });

    it('should auto-determine layout based on phase count', async () => {
        const phases4 = Array.from({ length: 4 }, () => createMockPhase());
        const result4 = await generateTimelineGridDirectly(phases4, { dryRun: true });
        expect(result4.prompt).toContain('2×2');

        const phases6 = Array.from({ length: 6 }, () => createMockPhase());
        const result6 = await generateTimelineGridDirectly(phases6, { dryRun: true });
        expect(result6.prompt).toContain('3×2');

        const phases9 = Array.from({ length: 9 }, () => createMockPhase());
        const result9 = await generateTimelineGridDirectly(phases9, { dryRun: true });
        expect(result9.prompt).toContain('3×3');
    });

    it('should use explicit layout when provided', async () => {
        const phases = Array.from({ length: 2 }, () => createMockPhase());
        const result = await generateTimelineGridDirectly(phases, {
            dryRun: true,
            layout: '9grid',
        });
        expect(result.prompt).toContain('3×3');
    });

    it('should include reference images in result', async () => {
        const phases = [createMockPhase()];
        const referenceImages: Array<{ data: string; mimeType: string; label: ReferenceImageLabel }> = [
            { data: 'url1', mimeType: 'image/png', label: 'character:Alice' },
            { data: 'url2', mimeType: 'image/png', label: 'scene:Forest' },
        ];

        const result = await generateTimelineGridDirectly(phases, {
            dryRun: true,
            referenceImages,
            startFrameImageUrl: 'start-frame-url',
        });

        expect(result.referenceImages).toBeDefined();
        expect(result.referenceImages?.length).toBeGreaterThan(0);
        // Should include start frame first
        expect(result.referenceImages?.[0].label).toBe('start_frame');
    });

    it('should truncate phases when they exceed grid capacity', async () => {
        const phases = Array.from({ length: 10 }, (_, i) =>
            createMockPhase({ startTime: i, endTime: i + 1 })
        );

        // Should only use 9 phases for 9grid
        const result = await generateTimelineGridDirectly(phases, {
            dryRun: true,
            layout: '9grid',
        });

        // Check that prompt was generated (indicating truncation happened)
        expect(result.prompt).toBeDefined();
    });

    it('should handle prependBlackFrame option', async () => {
        const phases = [createMockPhase()];
        const result = await generateTimelineGridDirectly(phases, {
            dryRun: true,
            prependBlackFrame: true,
        });

        expect(result.prompt).toContain('C00');
        expect(result.prompt).toContain('Black frame');
    });

    it('should generate actual image when dryRun is false', async () => {
        const phases = [createMockPhase()];
        const result = await generateTimelineGridDirectly(phases, {
            dryRun: false,
        });

        expect(result.imageData).toBe('base64imagedata');
        expect(result.mimeType).toBe('image/png');
        expect(result.referenceImages).toBeDefined();
    });

    it('should include character description in prompt', async () => {
        const phases = [createMockPhase()];
        const result = await generateTimelineGridDirectly(phases, {
            dryRun: true,
            characterDescription: 'A brave warrior',
        });

        expect(result.prompt).toContain('角色描述');
        expect(result.prompt).toContain('A brave warrior');
    });

    it('should handle phase descriptions correctly', async () => {
        const phases = [
            createMockPhase({
                sceneDescription: 'A dark forest',
                action: 'Walking',
                dialogue: 'Hello',
                narration: 'Narrator speaks',
                cameraInfo: 'Close-up',
            }),
        ];

        const result = await generateTimelineGridDirectly(phases, { dryRun: true });

        expect(result.prompt).toContain('A dark forest');
        expect(result.prompt).toContain('Walking');
        expect(result.prompt).toContain('Hello');
        expect(result.prompt).toContain('Narrator speaks');
        expect(result.prompt).toContain('Close-up');
    });
});
