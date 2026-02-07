/**
 * Tests for Subtitle Utilities
 */

import { describe, it, expect } from 'vitest';
import { generateSrtContent, generateTextSubtitles } from './subtitleUtils';
import type { PanelData } from '@/types/episode';

describe('generateSrtContent', () => {
    const createMockPanel = (overrides?: Partial<PanelData>): PanelData => ({
        id: 'panel1',
        order: 1,
        action: 'Test action',
        videoDuration: 5,
        dialogue: 'Test dialogue',
        ...overrides,
    } as PanelData);

    it('should generate SRT content with correct format', () => {
        const panels = [createMockPanel({ order: 1, dialogue: 'Hello', videoDuration: 5 })];
        const srt = generateSrtContent(panels);

        expect(srt).toContain('1\n');
        expect(srt).toContain('00:00:00,000 --> 00:00:05,000');
        expect(srt).toContain('Hello');
    });

    it('should handle multiple panels with cumulative timing', () => {
        const panels = [
            createMockPanel({ order: 1, dialogue: 'First', videoDuration: 5 }),
            createMockPanel({ order: 2, dialogue: 'Second', videoDuration: 3 }),
        ];
        const srt = generateSrtContent(panels);

        expect(srt).toContain('00:00:00,000 --> 00:00:05,000');
        expect(srt).toContain('00:00:05,000 --> 00:00:08,000');
        expect(srt).toContain('First');
        expect(srt).toContain('Second');
    });

    it('should skip panels without dialogue or narration', () => {
        const panels = [
            createMockPanel({ order: 1, dialogue: 'Has dialogue', videoDuration: 5 }),
            createMockPanel({ order: 2, dialogue: null, narration: null, videoDuration: 3 }),
            createMockPanel({ order: 3, dialogue: null, narration: 'Has narration', videoDuration: 4 }),
        ];
        const srt = generateSrtContent(panels);

        // Should only have 2 subtitle entries (panels 1 and 3)
        // Match lines that are just numbers (subtitle indices)
        const entryCount = (srt.match(/^\d+$/gm) || []).length;
        expect(entryCount).toBe(2);
        expect(srt).toContain('Has dialogue');
        expect(srt).toContain('Has narration');
    });

    it('should use default duration of 5 seconds when not provided', () => {
        const panels = [createMockPanel({ order: 1, dialogue: 'Test', videoDuration: undefined })];
        const srt = generateSrtContent(panels);

        expect(srt).toContain('00:00:00,000 --> 00:00:10,000');
    });

    it('should handle empty panels array', () => {
        const srt = generateSrtContent([]);
        expect(srt).toBe('');
    });

    it('should format time correctly with milliseconds', () => {
        const panels = [createMockPanel({ order: 1, dialogue: 'Test', videoDuration: 1.5 })];
        const srt = generateSrtContent(panels);

        expect(srt).toContain('00:00:00,000 --> 00:00:01,500');
    });
});

describe('generateTextSubtitles', () => {
    const createMockPanel = (overrides?: Partial<PanelData>): PanelData => ({
        id: 'panel1',
        order: 1,
        action: 'Test action',
        dialogue: 'Test dialogue',
        ...overrides,
    } as PanelData);

    it('should generate text subtitles with panel numbers', () => {
        const panels = [
            createMockPanel({ order: 1, dialogue: 'First dialogue' }),
            createMockPanel({ order: 2, dialogue: 'Second dialogue' }),
        ];
        const text = generateTextSubtitles(panels);

        expect(text).toContain('Panel 1:');
        expect(text).toContain('First dialogue');
        expect(text).toContain('Panel 2:');
        expect(text).toContain('Second dialogue');
    });

    it('should prefer dialogue over narration', () => {
        const panels = [
            createMockPanel({ order: 1, dialogue: 'Dialogue', narration: 'Narration' }),
        ];
        const text = generateTextSubtitles(panels);

        expect(text).toContain('Dialogue');
        expect(text).not.toContain('Narration');
    });

    it('should use narration when dialogue is not available', () => {
        const panels = [
            createMockPanel({ order: 1, dialogue: null, narration: 'Narration text' }),
        ];
        const text = generateTextSubtitles(panels);

        expect(text).toContain('Narration text');
    });

    it('should show "(No text)" when neither dialogue nor narration exists', () => {
        const panels = [
            createMockPanel({ order: 1, dialogue: null, narration: null }),
        ];
        const text = generateTextSubtitles(panels);

        expect(text).toContain('(No text)');
    });

    it('should handle empty panels array', () => {
        const text = generateTextSubtitles([]);
        expect(text).toBe('');
    });
});
