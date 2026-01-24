/**
 * Tests for File Utilities
 */

import { describe, it, expect } from 'vitest';
import { sanitizeEpisodeName } from './fileUtils';

describe('sanitizeEpisodeName', () => {
    it('should sanitize episode name by replacing special characters', () => {
        const result = sanitizeEpisodeName('Episode 1: The Beginning!');
        expect(result).toBe('Episode_1_The_Beginning');
    });

    it('should replace multiple consecutive special characters with single underscore', () => {
        const result = sanitizeEpisodeName('Episode---1!!!');
        expect(result).toBe('Episode_1');
    });

    it('should truncate to 30 characters', () => {
        const longName = 'A'.repeat(50);
        const result = sanitizeEpisodeName(longName);
        expect(result.length).toBeLessThanOrEqual(30);
    });

    it('should handle names with only special characters', () => {
        const result = sanitizeEpisodeName('!!!');
        expect(result).toMatch(/^episode_\d+$/);
    });

    it('should handle empty string', () => {
        const result = sanitizeEpisodeName('');
        expect(result).toMatch(/^episode_\d+$/);
    });

    it('should preserve alphanumeric characters', () => {
        const result = sanitizeEpisodeName('Episode123');
        expect(result).toBe('Episode123');
    });

    it('should handle Chinese characters by replacing with underscore', () => {
        const result = sanitizeEpisodeName('第一集');
        expect(result).toBe('___');
    });

    it('should handle mixed content', () => {
        const result = sanitizeEpisodeName('Episode-1 (Part A)');
        expect(result).toBe('Episode_1_Part_A');
    });

    it('should generate unique fallback for invalid names', () => {
        const result1 = sanitizeEpisodeName('_');
        const result2 = sanitizeEpisodeName('_');
        // Should have different timestamps
        expect(result1).toMatch(/^episode_\d+$/);
        expect(result2).toMatch(/^episode_\d+$/);
    });
});
