/**
 * Tests for Export Shared Utilities
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
    buildPanelWhereClause,
    getPublicExportUrl,
    setupExportDirectory,
    validateExportInput,
    ExportErrors,
    MAX_FILE_SIZE_BYTES,
    checkFileSize,
    type ExportFormat,
} from './shared';
import type { Prisma } from '@prisma/client';
import * as fs from 'node:fs';
import * as path from 'node:path';

// Mock fs module
vi.mock('node:fs', () => ({
    default: {
        existsSync: vi.fn(),
        mkdirSync: vi.fn(),
        statSync: vi.fn(),
    },
    existsSync: vi.fn(),
    mkdirSync: vi.fn(),
    statSync: vi.fn(),
}));

vi.mock('@/lib/config/server', () => ({
    getStorageExportsPath: vi.fn(() => 'public/exports'),
}));

describe('buildPanelWhereClause', () => {
    it('should build where clause for webtoon format', () => {
        const where = buildPanelWhereClause('webtoon');
        expect(where).toEqual({
            OR: [
                { imageUrl: { not: null } },
                { videoUrl: { not: null } },
                { aiVideoUrl: { not: null } },
                { audioUrl: { not: null } },
            ],
        });
    });

    it('should build where clause for video-full format', () => {
        const where = buildPanelWhereClause('video-full');
        expect(where).toEqual({
            OR: [
                { imageUrl: { not: null } },
                { videoUrl: { not: null } },
                { aiVideoUrl: { not: null } },
            ],
        });
    });

    it('should build where clause for audio-zip format', () => {
        const where = buildPanelWhereClause('audio-zip');
        expect(where).toEqual({ audioUrl: { not: null } });
    });

    it('should build where clause for video-zip format', () => {
        const where = buildPanelWhereClause('video-zip');
        expect(where).toEqual({ videoUrl: { not: null } });
    });

    it('should include panelIds filter when provided', () => {
        const where = buildPanelWhereClause('webtoon', ['id1', 'id2']);
        expect(where).toEqual({
            AND: [
                {
                    OR: [
                        { imageUrl: { not: null } },
                        { videoUrl: { not: null } },
                        { aiVideoUrl: { not: null } },
                        { audioUrl: { not: null } },
                    ],
                },
                { id: { in: ['id1', 'id2'] } },
            ],
        });
    });

    it('should not include panelIds filter when empty array', () => {
        const where = buildPanelWhereClause('webtoon', []);
        expect(where).toEqual({
            OR: [
                { imageUrl: { not: null } },
                { videoUrl: { not: null } },
                { aiVideoUrl: { not: null } },
                { audioUrl: { not: null } },
            ],
        });
    });

    it('should not include panelIds filter when null', () => {
        const where = buildPanelWhereClause('webtoon', null);
        expect(where).toEqual({
            OR: [
                { imageUrl: { not: null } },
                { videoUrl: { not: null } },
                { aiVideoUrl: { not: null } },
                { audioUrl: { not: null } },
            ],
        });
    });
});

describe('getPublicExportUrl', () => {
    it('should remove public/ prefix from storage path', () => {
        const url = getPublicExportUrl('public/exports', 'episode123', 'file.zip');
        expect(url).toBe('/exports/episode123/file.zip');
    });

    it('should handle storage path without public prefix', () => {
        const url = getPublicExportUrl('exports', 'episode123', 'file.zip');
        expect(url).toBe('/exports/episode123/file.zip');
    });

    it('should handle storage path with trailing slash', () => {
        const url = getPublicExportUrl('public/exports/', 'episode123', 'file.zip');
        expect(url).toBe('/exports/episode123/file.zip');
    });
});

describe('setupExportDirectory', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(fs.existsSync).mockReturnValue(false);
    });

    it('should create directory if it does not exist', () => {
        setupExportDirectory('episode123');
        expect(fs.mkdirSync).toHaveBeenCalledWith(
            expect.stringContaining('episode123'),
            { recursive: true }
        );
    });

    it('should not create directory if it exists', () => {
        vi.mocked(fs.existsSync).mockReturnValue(true);
        setupExportDirectory('episode123');
        expect(fs.mkdirSync).not.toHaveBeenCalled();
    });

    it('should return correct paths', () => {
        const result = setupExportDirectory('episode123');
        expect(result).toHaveProperty('exportsBaseDir');
        expect(result).toHaveProperty('exportDir');
        expect(result).toHaveProperty('exportsStoragePath');
        expect(result.exportDir).toContain('episode123');
    });
});

describe('validateExportInput', () => {
    it('should validate valid format', () => {
        const result = validateExportInput('webtoon');
        expect(result.valid).toBe(true);
    });

    it('should reject invalid format', () => {
        const result = validateExportInput('invalid-format');
        expect(result.valid).toBe(false);
        expect(result.error).toContain('Invalid export format');
    });

    it('should validate width range', () => {
        const result1 = validateExportInput('png', 100);
        expect(result1.valid).toBe(true);

        const result2 = validateExportInput('png', 7680);
        expect(result2.valid).toBe(true);

        const result3 = validateExportInput('png', 50);
        expect(result3.valid).toBe(false);
        expect(result3.error).toContain('Width must be between');

        const result4 = validateExportInput('png', 10000);
        expect(result4.valid).toBe(false);
    });

    it('should validate height range', () => {
        const result1 = validateExportInput('png', undefined, 100);
        expect(result1.valid).toBe(true);

        const result2 = validateExportInput('png', undefined, 7680);
        expect(result2.valid).toBe(true);

        const result3 = validateExportInput('png', undefined, 50);
        expect(result3.valid).toBe(false);
        expect(result3.error).toContain('Height must be between');
    });

    it('should validate panelIds array format', () => {
        const result1 = validateExportInput('webtoon', undefined, undefined, ['id1', 'id2']);
        expect(result1.valid).toBe(true);

        const result2 = validateExportInput('webtoon', undefined, undefined, []);
        expect(result2.valid).toBe(false);
        expect(result2.error).toContain('cannot be empty');

        const result3 = validateExportInput('webtoon', undefined, undefined, null);
        expect(result3.valid).toBe(true);

        const result4 = validateExportInput('webtoon', undefined, undefined, 'not-array' as any);
        expect(result4.valid).toBe(false);
        expect(result4.error).toContain('must be an array');
    });

    it('should validate panelIds are strings', () => {
        const result = validateExportInput('webtoon', undefined, undefined, ['id1', '', 123] as any);
        expect(result.valid).toBe(false);
        expect(result.error).toContain('non-empty strings');
    });
});

describe('checkFileSize', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('should return valid for file within size limit', () => {
        vi.mocked(fs.existsSync).mockReturnValue(true);
        vi.mocked(fs.statSync).mockReturnValue({
            size: 1024 * 1024, // 1MB
        } as any);

        const result = checkFileSize('/path/to/file', MAX_FILE_SIZE_BYTES);
        expect(result.valid).toBe(true);
        expect(result.size).toBe(1024 * 1024);
    });

    it('should return invalid for file exceeding size limit', () => {
        vi.mocked(fs.existsSync).mockReturnValue(true);
        vi.mocked(fs.statSync).mockReturnValue({
            size: MAX_FILE_SIZE_BYTES + 1,
        } as any);

        const result = checkFileSize('/path/to/file', MAX_FILE_SIZE_BYTES);
        expect(result.valid).toBe(false);
        expect(result.error).toContain('exceeds maximum');
    });

    it('should return invalid for non-existent file', () => {
        vi.mocked(fs.existsSync).mockReturnValue(false);

        const result = checkFileSize('/path/to/file', MAX_FILE_SIZE_BYTES);
        expect(result.valid).toBe(false);
        expect(result.error).toContain('does not exist');
    });

    it('should handle errors gracefully', () => {
        vi.mocked(fs.existsSync).mockReturnValue(true);
        vi.mocked(fs.statSync).mockImplementation(() => {
            throw new Error('Permission denied');
        });

        const result = checkFileSize('/path/to/file', MAX_FILE_SIZE_BYTES);
        expect(result.valid).toBe(false);
        expect(result.error).toContain('Permission denied');
    });
});

describe('ExportErrors', () => {
    it('should have all required error messages', () => {
        expect(ExportErrors.EPISODE_NOT_FOUND).toBe('Episode not found');
        expect(ExportErrors.NO_PANELS).toBe('No panels to export');
        expect(ExportErrors.NO_VIDEOS).toBe('No videos available for stitching');
        expect(ExportErrors.NO_AUDIO).toBe('No audio files available for export');
        expect(ExportErrors.INVALID_FORMAT).toBe('Invalid export format');
        expect(ExportErrors.VALIDATION_FAILED).toBe('Export validation failed');
        expect(ExportErrors.PROCESSING_FAILED).toBe('Export processing failed');
        expect(ExportErrors.UNKNOWN_ERROR).toBe('Unknown error occurred during export');
    });
});
