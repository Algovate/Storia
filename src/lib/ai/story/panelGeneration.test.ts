import { describe, it, expect, vi, beforeEach } from 'vitest';
import { generatePanelsForAllScenes } from './panelGeneration';
import { unifiedAI } from '../unifiedClient';

// Mock dependencies
vi.mock('../unifiedClient', () => ({
    unifiedAI: {
        models: {
            generateContent: vi.fn()
        }
    }
}));

vi.mock('../config', () => ({
    buildContentArray: vi.fn().mockImplementation((prompt) => [{ role: 'user', parts: [{ text: prompt }] }])
}));

vi.mock('@/lib/config/server', () => ({
    getEffectiveModel: vi.fn().mockReturnValue('models/gemini-3-flash'),
    getStoryParseTemplatesConfig: vi.fn().mockReturnValue({
        templates: {
            generatePanelsForAllScenes: 'Start Template... {scenesList} ...End Template',
            panelRules: 'Rules...'
        }
    }),
    getAnalysisConfig: vi.fn().mockReturnValue({
        ai_analysis: {
            max_panel_duration: 15
        }
    })
}));

vi.mock('@/lib/config/loader', () => ({
    getModelsConfig: vi.fn().mockReturnValue({})
}));

vi.mock('@/lib/infra/logger', () => ({
    logger: {
        info: vi.fn(),
        warn: vi.fn(),
        error: vi.fn(),
        debug: vi.fn()
    }
}));

describe('generatePanelsForAllScenes', () => {
    const mockScenes = [
        {
            name: 'Scene 1',
            description: 'Description 1',
            mood: 'Mood 1',
            setting: 'Setting 1',
            sceneReason: 'Reason 1'
        },
        {
            name: 'Scene 2',
            description: 'Description 2',
            mood: 'Mood 2',
            setting: 'Setting 2',
            sceneReason: 'Reason 2'
        }
    ];

    const mockOptions = {
        characters: [],
        targetDuration: 60,
        editingBuffer: 1.2
    };

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('should handle correctly formatted object response', async () => {
        const mockResponse = {
            scene_1: {
                panels: [
                    { action: 'S1P1', startFrame: { description: 'S1P1 Frame' }, estimatedDuration: 5 }
                ]
            },
            scene_2: {
                panels: [
                    { action: 'S2P1', startFrame: { description: 'S2P1 Frame' }, estimatedDuration: 5 }
                ]
            }
        };

        (unifiedAI.models.generateContent as any).mockResolvedValue({
            text: JSON.stringify(mockResponse)
        });

        const result = await generatePanelsForAllScenes(mockScenes, mockOptions);

        expect(result.get(0)?.panels).toHaveLength(1);
        expect(result.get(0)?.panels[0].action).toBe('S1P1');
        expect(result.get(1)?.panels).toHaveLength(1);
        expect(result.get(1)?.panels[0].action).toBe('S2P1');
    });

    it('should handle array response (reproduction case)', async () => {
        // This simulates the structure we saw in the logs: an array of single-key objects
        const mockArrayResponse = [
            {
                scene_1: {
                    panels: [
                        { action: 'S1P1 Array', startFrame: { description: 'S1P1 Frame' }, estimatedDuration: 5 }
                    ]
                }
            },
            {
                scene_2: {
                    panels: [
                        { action: 'S2P1 Array', startFrame: { description: 'S2P1 Frame' }, estimatedDuration: 5 }
                    ]
                }
            }
        ];

        (unifiedAI.models.generateContent as any).mockResolvedValue({
            text: JSON.stringify(mockArrayResponse)
        });

        const result = await generatePanelsForAllScenes(mockScenes, mockOptions);

        expect(result.get(0)?.panels).toHaveLength(1);
        expect(result.get(0)?.panels[0].action).toBe('S1P1 Array');
        expect(result.get(1)?.panels).toHaveLength(1);
        expect(result.get(1)?.panels[0].action).toBe('S2P1 Array');
    });

    it('should auto-fix charactersOnScreen when dialogueSpeakerName is missing from it', async () => {
        const mockResponse = {
            scene_1: {
                panels: [
                    {
                        action: 'S1 dialogue mismatch',
                        dialogue: '你好',
                        dialogueSpeakerName: '婴宁',
                        charactersOnScreen: ['王子服'],
                        startFrame: { description: 'S1P1 Frame' },
                        estimatedDuration: 5
                    }
                ]
            },
            scene_2: {
                panels: [
                    { action: 'S2P1', startFrame: { description: 'S2P1 Frame' }, estimatedDuration: 5 }
                ]
            }
        };

        (unifiedAI.models.generateContent as any).mockResolvedValue({
            text: JSON.stringify(mockResponse)
        });

        const result = await generatePanelsForAllScenes(mockScenes, mockOptions);
        const s1 = result.get(0)?.panels[0];

        expect(s1).toBeDefined();
        expect(s1?.charactersOnScreen).toEqual(['王子服', '婴宁']);
    });
});
