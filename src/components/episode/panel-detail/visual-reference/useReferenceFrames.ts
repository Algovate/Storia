import { useMemo } from "react";
import type { Panel } from "@/types/episode";
import type { VideoModelCapabilities } from "@/lib/modelCapabilities/types";
import { canGenerateGrid } from "@/lib/modelCapabilities/gridSupport";
import type { ReferenceFrameData } from "./types";

interface UseReferenceFramesProps {
    panel: Panel;
    modelCapabilities?: VideoModelCapabilities | null;
    onStartFrameChange?: (url: string | null) => void;
    onGenerateShotTimelineGrid?: (options?: any) => Promise<any>;
    shotTimelineGridImage?: string | null;
    linkedEndFrame: { imageUrl: string | null; isGrid: boolean } | null;
    endFrameUrl: string | null;
    supportsEndFrame: boolean;
}

export function useReferenceFrames({
    panel,
    modelCapabilities,
    onStartFrameChange,
    onGenerateShotTimelineGrid,
    shotTimelineGridImage,
    linkedEndFrame,
    endFrameUrl,
    supportsEndFrame,
}: UseReferenceFramesProps) {
    // Extract model capabilities
    const supportsStartFrame = modelCapabilities?.supportsStartFrame ?? true;
    const canShowGrid = useMemo(() =>
        canGenerateGrid(modelCapabilities) || !!onGenerateShotTimelineGrid,
        [modelCapabilities, onGenerateShotTimelineGrid]
    );

    // Grid image URL
    const gridImageUrl = shotTimelineGridImage || panel.shotTimelineGridImageUrl || null;

    // Build frame data
    const frames: ReferenceFrameData[] = useMemo(() => {
        // Logic to determine effective end frame
        const isAutoLinked = panel.autoLinkEndFrame === true && !endFrameUrl && !!linkedEndFrame?.imageUrl;
        const effectiveEndFrameUrl = endFrameUrl || (isAutoLinked ? linkedEndFrame?.imageUrl : null);

        return [
            {
                type: 'start',
                imageUrl: panel.imageUrl,
                label: '起始画面',
                status: panel.imageUrl ? (supportsStartFrame ? 'active' : 'disabled') : 'inactive',
                isSupported: supportsStartFrame,
                canUpload: supportsStartFrame && !!onStartFrameChange,
                canGenerate: supportsStartFrame,
                canRemove: supportsStartFrame && !!panel.imageUrl && !!onStartFrameChange,
            },
            {
                type: 'grid',
                imageUrl: gridImageUrl,
                label: '多镜头预览 (GRID PREVIEW)',
                emptyLabel: ' Grid 预览',
                status: gridImageUrl ? 'active' : 'inactive',
                isSupported: canShowGrid,
                canUpload: false, // Grid is always generated, never uploaded
                canGenerate: canShowGrid && !!onGenerateShotTimelineGrid,
                canRemove: false,
            },
            {
                type: 'end',
                imageUrl: effectiveEndFrameUrl,
                label: isAutoLinked ? (linkedEndFrame?.isGrid ? '尾帧 (Linked Grid)' : '尾帧 (Linked)') : '结束画面 (END FRAME)',
                status: effectiveEndFrameUrl ? (supportsEndFrame ? 'active' : 'disabled') : 'inactive',
                isSupported: supportsEndFrame,
                canUpload: supportsEndFrame,
                canGenerate: false, // 尾帧不支持生成，仅支持上传；主要用于与后续分镜链接
                canRemove: false, // End frame is managed through keyframes
            },
        ];
    }, [
        panel.imageUrl,
        endFrameUrl,
        gridImageUrl,
        supportsStartFrame,
        supportsEndFrame,
        canShowGrid,
        onStartFrameChange,
        onGenerateShotTimelineGrid,
        linkedEndFrame,
        panel.autoLinkEndFrame
    ]);

    // Check if section has any content
    const hasContent = useMemo(() =>
        frames.some(f => f.imageUrl || f.isSupported),
        [frames]
    );

    return {
        frames,
        hasContent,
    };
}
