import { describe, it, expect } from 'vitest';
import { identifyCharactersOnScreen } from './utils';

describe('identifyCharactersOnScreen', () => {
    const mockCharacters = [
        { name: 'Alice', id: '1' },
        { name: 'Bob', id: '2' },
        { name: 'Charlie', id: '3' }
    ];

    it('should prioritize charactersOnScreen annotation', () => {
        const panel = {
            action: 'Alice is walking.',
            charactersOnScreen: JSON.stringify(['Bob'])
        };

        const result = identifyCharactersOnScreen(panel, mockCharacters);
        expect(result).toHaveLength(1);
        expect(result[0].name).toBe('Bob');
    });

    it('should fall back to heuristic if charactersOnScreen is missing', () => {
        const panel = {
            action: 'Alice and Charlie are walking.'
        };

        const result = identifyCharactersOnScreen(panel, mockCharacters);
        expect(result).toHaveLength(2);
        expect(result.map(c => c.name).sort()).toEqual(['Alice', 'Charlie']);
    });

    it('should fall back to heuristic if charactersOnScreen is empty array', () => {
        const panel = {
            action: 'Alice is walking.',
            charactersOnScreen: '[]'
        };

        const result = identifyCharactersOnScreen(panel, mockCharacters);
        expect(result).toHaveLength(1);
        expect(result[0].name).toBe('Alice');
    });

    it('should handle JSON parse errors gracefully and fall back to heuristic', () => {
        const panel = {
            action: 'Alice is walking.',
            charactersOnScreen: '{invalid json}'
        };

        const result = identifyCharactersOnScreen(panel, mockCharacters);
        expect(result).toHaveLength(1);
        expect(result[0].name).toBe('Alice');
    });

    it('should return empty array if no matches found', () => {
        const panel = {
            action: 'The sun is shining.'
        };

        const result = identifyCharactersOnScreen(panel, mockCharacters);
        expect(result).toHaveLength(0);
    });

    it('should verify text from dialogue and narration as well', () => {
        const panel = {
            action: 'Nothing happens.',
            dialogue: 'Hello Alice',
            narration: 'Bob was silent.'
        };

        const result = identifyCharactersOnScreen(panel, mockCharacters);
        expect(result).toHaveLength(2);
        expect(result.map(c => c.name).sort()).toEqual(['Alice', 'Bob']);
    });
});
