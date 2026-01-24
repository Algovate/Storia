import type { Panel } from "@/types/episode";
import { useVideoModelCapabilities } from "@/hooks/useVideoModelCapabilities";
import { useToast } from "@/components/ui";
import { Info } from "lucide-react";

// Sub-components
import { StartFrameSection } from "./StartFrameSection";
import { ShotTimelineSection } from "./ShotTimelineSection";
import { VideoEffectsSection } from "./VideoEffectsSection";
import { PanelVideoModelSelector } from "./PanelVideoModelSelector";


interface VideoConfig {
    duration: number;
    cameraMotion: string;
    transitionType: string;
    bgmMood: string;
    enableModelAudio?: boolean;
    durationLocked?: boolean;
    actualDuration?: number;
    targetDuration: number | null;
    characterId?: string;
}

interface VideoTabProps {
    panel: Panel;
    episodeId: string;
    videoConfig?: VideoConfig;
    videoModel?: string | null;
    episodeVideoModel?: string; // Episode's default video model
    onVideoConfigChange?: (field: string, value: string | number | boolean) => void;
    onStartFrameChange?: (url: string | null) => void;
    onPreviewImageChange?: (url: string | null) => void;
    onPanelUpdate?: (updates: Partial<Panel>) => Promise<void>; // For updating panel fields like videoModel
    // Shot Timeline props
    onGenerateShotTimelineGrid?: (options?: { saveToPanel?: boolean; regeneratePlan?: boolean }) => Promise<{ plan: any; formattedTimeline: string | null; gridImage?: { imageData: string; mimeType: string; prompt: string } | null; gridImageUrl?: string | null; saved?: boolean; savedPlan?: boolean; savedGrid?: boolean }>;
    isGeneratingShotTimelineGrid?: boolean;
    shotTimelinePlan?: any;
    shotTimelineGridImage?: string | null;
}

export function VideoTab({
    panel,
    episodeId,
    videoConfig,
    videoModel,
    episodeVideoModel,
    onVideoConfigChange,
    onStartFrameChange,
    onPreviewImageChange,
    onPanelUpdate,
    onGenerateShotTimelineGrid,
    isGeneratingShotTimelineGrid,
    shotTimelinePlan,
    shotTimelineGridImage,
}: VideoTabProps) {
    const { success, error: showError } = useToast();
    
    // Get full model capabilities
    const modelCapabilities = useVideoModelCapabilities(videoModel);
    
    // Extract commonly used capabilities
    const supportsMultiShotNarrative = modelCapabilities?.supportsMultiShotNarrative ?? false;

    // Handle video model change
    const handleVideoModelChange = async (newModel: string | null) => {
        if (!onPanelUpdate) {
            showError("Panel更新功能不可用");
            return;
        }

        try {
            await onPanelUpdate({ videoModel: newModel });
            success(newModel 
                ? `已切换到自定义模型: ${newModel}` 
                : "已恢复使用剧集默认模型"
            );
        } catch (error) {
            console.error("Failed to update video model:", error);
            showError("无法更新视频模型，请重试");
        }
    };

    return (
        <div className="space-y-4 pt-1 px-1">
            {/* Video Model Selector - Show if episodeVideoModel is provided */}
            {episodeVideoModel && onPanelUpdate && (
                <div className="flex items-center justify-between py-2 px-3 bg-muted/30 rounded-lg">
                    <div className="text-sm font-medium">视频生成模型</div>
                    <PanelVideoModelSelector
                        panel={panel}
                        episodeVideoModel={episodeVideoModel}
                        onModelChange={handleVideoModelChange}
                    />
                </div>
            )}

            {/* Info message if using custom model */}
            {panel.videoModel && (
                <div className="flex items-center gap-2 px-3 py-2 bg-blue-50 dark:bg-blue-950 text-blue-700 dark:bg-blue-300 rounded-lg text-sm">
                    <Info className="h-4 w-4 flex-shrink-0" />
                    <span>此分镜使用自定义视频模型，覆盖剧集默认设置</span>
                </div>
            )}
            {/* Start Frame Section - Always show if panel has image or end frame */}
            <StartFrameSection
                panel={panel}
                episodeId={episodeId}
                videoModel={videoModel}
                modelCapabilities={modelCapabilities}
                onStartFrameChange={onStartFrameChange}
                onPreviewImageChange={onPreviewImageChange}
                shotTimelineGridImage={shotTimelineGridImage}
                onGenerateShotTimelineGrid={onGenerateShotTimelineGrid}
                isGeneratingShotTimelineGrid={isGeneratingShotTimelineGrid}
            />

            {/* Shot Timeline Section - Only show if model supports multi-shot narrative */}
            {supportsMultiShotNarrative && (
                <ShotTimelineSection
                    panel={panel}
                    videoModel={videoModel}
                    modelCapabilities={modelCapabilities}
                    onPreviewImageChange={onPreviewImageChange}
                    onGenerateShotTimelineGrid={onGenerateShotTimelineGrid}
                    isGeneratingShotTimelineGrid={isGeneratingShotTimelineGrid}
                    shotTimelinePlan={shotTimelinePlan}
                    shotTimelineGridImage={shotTimelineGridImage}
                />
            )}

            {/* Video Effects Section */}
            <VideoEffectsSection
                videoConfig={videoConfig}
                onVideoConfigChange={onVideoConfigChange}
            />
        </div>
    );
}
