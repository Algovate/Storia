"use client";

import { useRouter } from "next/navigation";
import Image from "next/image";
import { Film, ExternalLink } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import type { Panel } from "@/types/episode";
import { resolvePanelAudioUrl } from "@/lib/panels/audioUtils";
import { Button } from "@/components/ui";

interface ScenePanelsPreviewProps {
    panels: Panel[];
    episodeId?: string;
    sceneId?: string;
    maxVisible?: number; // 默认9个（3行x3列）
}

export function ScenePanelsPreview({
    panels,
    episodeId,
    sceneId,
    maxVisible = 9,
}: ScenePanelsPreviewProps) {
    const router = useRouter();
    // Sort panels by order, handling cases where order might be undefined
    const sortedPanels = [...panels].sort((a, b) => {
        const orderA = a.order ?? 0;
        const orderB = b.order ?? 0;
        return orderA - orderB;
    });
    const visiblePanels = sortedPanels.slice(0, maxVisible);
    const remainingCount = sortedPanels.length - maxVisible;

    const handlePanelClick = (panel: Panel) => {
        if (!episodeId) return;
        const params = new URLSearchParams();
        params.set("panelId", panel.id);
        if (sceneId) {
            params.set("highlightScene", sceneId);
        }
        router.push(`/episodes/${episodeId}/panels?${params.toString()}`);
    };

    const handleViewAll = () => {
        if (!episodeId) return;
        const params = new URLSearchParams();
        if (sceneId) {
            params.set("highlightScene", sceneId);
        }
        router.push(`/episodes/${episodeId}/panels?${params.toString()}`);
    };

    if (sortedPanels.length === 0) {
        return null;
    }

    return (
        <div className="space-y-2 pt-2 border-t border-border/40">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                    分镜 ({sortedPanels.length})
                </div>
                {remainingCount > 0 && (
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleViewAll}
                        className="h-6 px-2 text-[10px] text-primary hover:text-primary"
                    >
                        查看全部
                        <ExternalLink className="h-3 w-3 ml-1" />
                    </Button>
                )}
            </div>

            {/* Panels Grid */}
            <div className="grid grid-cols-3 gap-2">
                {visiblePanels.map((panel, idx) => (
                    <PanelPreviewCard
                        key={panel.id}
                        panel={panel}
                        indexInScene={idx}
                        onClick={() => handlePanelClick(panel)}
                    />
                ))}
                {remainingCount > 0 && (
                    <button
                        onClick={handleViewAll}
                        className="p-2 rounded-md bg-muted/10 border border-dashed border-border/40 hover:border-primary/40 hover:bg-muted/20 transition-colors flex flex-col items-center justify-center text-[10px] text-muted-foreground hover:text-primary"
                    >
                        <div className="text-xs font-medium mb-0.5">+{remainingCount}</div>
                        <div>更多</div>
                    </button>
                )}
            </div>
        </div>
    );
}

interface PanelPreviewCardProps {
    panel: Panel;
    indexInScene: number;
    onClick: () => void;
}

function PanelPreviewCard({ panel, indexInScene, onClick }: PanelPreviewCardProps) {
    const hasImage = !!panel.imageUrl;
    const hasAudio = !!resolvePanelAudioUrl(panel);
    const hasVideo = !!panel.videoUrl;

    // Get camera type label
    const getCameraLabel = (cameraType?: string | null) => {
        if (!cameraType) return null;
        const labels: Record<string, string> = {
            closeup: "特写",
            medium: "中景",
            wide: "远景",
            pov: "POV",
            "over-shoulder": "过肩",
        };
        return labels[cameraType] || cameraType;
    };

    const cameraLabel = getCameraLabel(panel.cameraType);

    return (
        <button
            onClick={onClick}
            className={cn(
                "group relative p-2 rounded-md border transition-all text-left",
                "bg-muted/20 border-border/40",
                "hover:border-primary/40 hover:bg-muted/30",
                "cursor-pointer"
            )}
            title={`分镜 #${(panel.order ?? indexInScene) + 1}: ${panel.action}${panel.dialogue ? `\n对话: ${panel.dialogue}` : ""}`}
        >
            {/* Thumbnail or Placeholder */}
            <div className="relative w-full aspect-square rounded overflow-hidden bg-muted mb-1.5">
                {hasImage ? (
                    <Image
                        src={panel.imageUrl!}
                        alt={`分镜 ${(panel.order ?? indexInScene) + 1}`}
                        fill
                        className="object-cover"
                        sizes="(max-width: 520px) 33vw, 160px"
                        loading="lazy"
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center">
                        <Film className="h-6 w-6 text-muted-foreground/30" />
                    </div>
                )}
                
                {/* Status Indicators */}
                <div className="absolute top-1 right-1 flex items-center gap-0.5">
                    {hasImage && (
                        <div className="w-2 h-2 rounded-full bg-green-500 border border-background" title="已生成图片" />
                    )}
                    {hasAudio && (
                        <div className="w-2 h-2 rounded-full bg-blue-500 border border-background" title="已生成音频" />
                    )}
                    {hasVideo && (
                        <div className="w-2 h-2 rounded-full bg-purple-500 border border-background" title="已生成视频" />
                    )}
                </div>

                {/* Index Badge */}
                <div className="absolute top-1 left-1 w-5 h-5 rounded bg-background/80 backdrop-blur-sm border border-border/40 flex items-center justify-center">
                    <span className="text-[9px] font-medium text-foreground">
                        #{(panel.order ?? indexInScene) + 1}
                    </span>
                </div>
            </div>

            {/* Camera Type Label */}
            {cameraLabel && (
                <div className="mb-1">
                    <span className="inline-flex px-1.5 py-0.5 rounded text-[9px] bg-primary/10 text-primary border border-primary/20 font-medium">
                        {cameraLabel}
                    </span>
                </div>
            )}

            {/* Action Description */}
            <div className="text-[10px] text-foreground/80 line-clamp-2 leading-tight">
                {panel.action}
            </div>

            {/* Hover Overlay - Show full info */}
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors rounded-md pointer-events-none" />
        </button>
    );
}
