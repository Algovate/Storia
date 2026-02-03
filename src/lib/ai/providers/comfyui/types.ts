export interface UniversalWorkflowNodeMapping {
    // Prompt
    promptNodeId?: string;
    promptInputKey?: string; // Default: 'text' or 'value'
    negativePromptNodeId?: string;
    negativePromptInputKey?: string; // Default: 'text' or 'value'

    // Seed
    seedNodeIds?: string[];
    seedInputKey?: string; // Default: 'seed' or 'noise_seed'

    // Resolution
    resolutionNodeId?: string;
    widthInputKey?: string; // Default: 'width'
    heightInputKey?: string; // Default: 'height'
    defaultSquareSize?: number;

    // Frame Count / Duration
    frameCountNodeId?: string;
    frameCountInputKey?: string; // Default: 'length' or 'frame_count'

    // Inputs (Image or Video)
    inputImageNodeId?: string; // Maps to input.image or input.startFrame
    inputImageInputKey?: string; // Default: 'image'

    endImageNodeId?: string; // Maps to input.endFrame
    endImageInputKey?: string; // Default: 'image'

    // Static Overrides
    staticOverrides?: {
        [nodeId: string]: {
            [key: string]: any
        }
    };

    // ControlNet
    controlNetStrengthNodeId?: string;
    controlNetStrengthInputKey?: string; // Default: 'strength'
}

export interface WorkflowDefinition {
    modelIds: string[]; // Supports multiple model IDs sharing the same workflow
    type: "image" | "video";
    path: string;
    mapping: UniversalWorkflowNodeMapping;
}

export interface CommonGenerationInput {
    aspectRatio?: string;
    size?: string;
    resolution?: string;
    [key: string]: any;
}

export type ResultMapper<O> = (result: { data: Buffer; mimeType: string }) => O;

export interface ExecutionResult {
    data: Buffer;
    mimeType: string;
}

export interface WorkflowContext {
    client: any; // Keep it as any or import ComfyUIClient if needed, but let's use any for decoupling types
}
