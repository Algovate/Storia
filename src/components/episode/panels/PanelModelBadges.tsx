"use client";

import { Film, Palette } from "lucide-react";
import { Badge } from "@/components/ui";
import type { Panel } from "@/types/episode";

interface PanelModelBadgesProps {
    panel: Panel;
    episodeVideoModel?: string;
    episodeImageModel?: string;
    className?: string;
}

/**
 * Displays model override badges for panels with custom video or image models
 * Shows blue badge for video model, purple badge for image model
 */
export function PanelModelBadges({
    panel,
    episodeVideoModel,
    episodeImageModel,
    className = "absolute bottom-2 left-2",
}: PanelModelBadgesProps) {
    const hasCustomModels = panel.videoModel || panel.imageGenModel;

    if (!hasCustomModels) {
        return null;
    }

    return (
        <div className={`flex gap-1 z-10 ${className}`}>
            {panel.videoModel && (
                <Badge
                    variant="secondary"
                    className="text-[9px] h-5 px-1.5 bg-blue-500/90 text-white border-0 hover:bg-blue-600 cursor-help"
                    title={`视频模型: ${panel.videoModel} (默认: ${episodeVideoModel || "未知"})`}
                >
                    <Film className="w-2.5 h-2.5 mr-0.5" />
                    自定义
                </Badge>
            )}
            {panel.imageGenModel && (
                <Badge
                    variant="secondary"
                    className="text-[9px] h-5 px-1.5 bg-purple-500/90 text-white border-0 hover:bg-purple-600 cursor-help"
                    title={`首帧图模型: ${panel.imageGenModel} (默认: ${episodeImageModel || "未知"})`}
                >
                    <Palette className="w-2.5 h-2.5 mr-0.5" />
                    自定义
                </Badge>
            )}
        </div>
    );
}
