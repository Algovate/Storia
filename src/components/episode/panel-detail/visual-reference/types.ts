/**
 * Visual Reference Section - Type Definitions
 * 
 * Defines types for the visual reference system including frame types,
 * status indicators, and upload/generation handlers.
 */

export type ReferenceFrameType = 'start' | 'end' | 'grid';

export type FrameStatus = 'active' | 'inactive' | 'disabled';

export interface ReferenceFrameData {
    type: ReferenceFrameType;
    imageUrl: string | null;
    label: string;
    emptyLabel?: string;
    status: FrameStatus;
    isSupported: boolean;
    canUpload: boolean;
    canGenerate: boolean;
    canRemove: boolean;
}

export interface FrameActionHandlers {
    onUpload?: (file: File) => Promise<void>;
    onGenerate?: () => Promise<void>;
    onRemove?: () => void;
    onPreview?: (url: string, title: string) => void;
    onHistory?: () => void;
    onDryRun?: () => void;
}

export interface FrameLoadingState {
    isUploading: boolean;
    isGenerating: boolean;
}
