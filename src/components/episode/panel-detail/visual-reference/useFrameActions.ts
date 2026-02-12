import { useState } from "react";
import type { Panel } from "@/types/episode";
import type { FrameActionHandlers, FrameLoadingState } from "./types";

interface UseFrameActionsProps {
    episodeId: string;
    panel: Panel;
    onStartFrameChange?: (url: string | null) => void;
    onGenerateShotTimelineGrid?: (options?: {
        saveToPanel?: boolean;
        regeneratePlan?: boolean;
    }) => Promise<any>;
    onOpenImageLightbox?: (url: string, title: string) => void;
    onGridDryRun?: () => Promise<void>;
    isGeneratingShotTimelineGrid?: boolean;
}

export function useFrameActions({
    episodeId,
    panel,
    onStartFrameChange,
    onGenerateShotTimelineGrid,
    onOpenImageLightbox,
    onGridDryRun,
    isGeneratingShotTimelineGrid = false,
}: UseFrameActionsProps) {
    // Loading states
    const [isUploadingStartFrame, setIsUploadingStartFrame] = useState(false);
    const [isGeneratingStartFrame, setIsGeneratingStartFrame] = useState(false);
    const [isUploadingEndFrame, setIsUploadingEndFrame] = useState(false);
    const [isGeneratingEndFrame, setIsGeneratingEndFrame] = useState(false);

    // Upload handlers
    const handleStartFrameUpload = async (file: File) => {
        if (!onStartFrameChange) return;

        setIsUploadingStartFrame(true);
        try {
            const arrayBuffer = await file.arrayBuffer();
            const base64Data = Buffer.from(arrayBuffer).toString("base64");

            const response = await fetch(`/api/episodes/${episodeId}/panels/${panel.id}/image`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    imageData: base64Data,
                    mimeType: file.type
                }),
            });

            if (!response.ok) throw new Error("Upload failed");

            const data = await response.json();
            if (data.imageUrl) {
                onStartFrameChange(data.imageUrl);
            }
        } catch (error) {
            console.error("Failed to upload start frame:", error);
        } finally {
            setIsUploadingStartFrame(false);
        }
    };

    const handleEndFrameUpload = async (file: File) => {
        setIsUploadingEndFrame(true);
        try {
            const formData = new FormData();
            formData.append("file", file);

            const response = await fetch(`/api/episodes/${episodeId}/panels/${panel.id}/end-frame`, {
                method: "PUT",
                body: formData,
            });

            if (!response.ok) throw new Error("Upload failed");

            // End frame is stored in keyframes, need to refresh
            window.location.reload();
        } catch (error) {
            console.error("Failed to upload end frame:", error);
        } finally {
            setIsUploadingEndFrame(false);
        }
    };

    // Generation handlers
    const handleGenerateStartFrame = async () => {
        setIsGeneratingStartFrame(true);
        try {
            const response = await fetch(`/api/episodes/${episodeId}/panels/generate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ panelId: panel.id }),
            });

            if (!response.ok) throw new Error("Generation failed");
            // Image will be updated via socket/refetch
        } catch (error) {
            console.error("Failed to generate start frame:", error);
        } finally {
            setIsGeneratingStartFrame(false);
        }
    };

    const handleGenerateEndFrame = async () => {
        setIsGeneratingEndFrame(true);
        try {
            const response = await fetch(`/api/episodes/${episodeId}/panels/${panel.id}/end-frame`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ timeRatio: 1.0 }),
            });

            if (!response.ok) throw new Error("Generation failed");
            // End frame will be updated via socket/refetch
        } catch (error) {
            console.error("Failed to generate end frame:", error);
        } finally {
            setIsGeneratingEndFrame(false);
        }
    };

    const handleGenerateGrid = async () => {
        if (!onGenerateShotTimelineGrid) return;
        await onGenerateShotTimelineGrid({
            regeneratePlan: false,
            saveToPanel: true
        });
    };

    // Build handlers for each frame type
    const getHandlers = (
        frameType: 'start' | 'end' | 'grid',
        setHistoryType: (type: "PANEL_IMAGE" | "GRID_IMAGE") => void,
        setShowHistory: (show: boolean) => void
    ): FrameActionHandlers => {
        const handlers: FrameActionHandlers = {
            onPreview: onOpenImageLightbox,
        };

        if (frameType === 'start') {
            handlers.onUpload = handleStartFrameUpload;
            handlers.onGenerate = handleGenerateStartFrame;
            handlers.onRemove = onStartFrameChange ? () => onStartFrameChange(null) : undefined;
            handlers.onHistory = () => {
                setHistoryType("PANEL_IMAGE");
                setShowHistory(true);
            };
        } else if (frameType === 'end') {
            handlers.onUpload = handleEndFrameUpload;
            handlers.onGenerate = handleGenerateEndFrame;
        } else if (frameType === 'grid') {
            handlers.onGenerate = handleGenerateGrid;
            handlers.onHistory = () => {
                setHistoryType("GRID_IMAGE");
                setShowHistory(true);
            };
            handlers.onDryRun = onGridDryRun;
        }

        return handlers;
    };

    // Build loading states for each frame type
    const getLoadingState = (frameType: 'start' | 'end' | 'grid'): FrameLoadingState => {
        if (frameType === 'start') {
            return {
                isUploading: isUploadingStartFrame,
                isGenerating: isGeneratingStartFrame,
            };
        } else if (frameType === 'end') {
            return {
                isUploading: isUploadingEndFrame,
                isGenerating: isGeneratingEndFrame,
            };
        } else {
            return {
                isUploading: false,
                isGenerating: isGeneratingShotTimelineGrid,
            };
        }
    };

    return {
        getHandlers,
        getLoadingState,
    };
}
