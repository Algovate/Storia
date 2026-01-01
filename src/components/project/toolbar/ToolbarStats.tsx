import { Badge, Separator } from "@/components/ui";
import { ComicModeBadge } from "@/components/project";
import { Clock, Image as ImageIcon, Mic, Volume2, Video } from "lucide-react";
import type { Project, Panel } from "@/types/project";
import { STYLE_PRESETS } from "@/lib/constants";
import { calculateProjectTimeline, formatTime, getTotalDuration } from "@/lib/timelineConfig";

export interface ToolbarStatsProps {
    project: Project | null;
    panels: Panel[];
    generatedCount: number;
    panelsWithAudio: number;
    panelsWithSfx: number;
    panelsWithVideo: number;
}

export function ToolbarStats({
    project,
    panels,
    generatedCount,
    panelsWithAudio,
    panelsWithSfx,
    panelsWithVideo,
}: ToolbarStatsProps) {
    // Find matching style preset
    const getStyleLabel = () => {
        if (!project?.imageStyle) return null;
        const normalizedStyle = project.imageStyle.trim();

        // Try strict match on value or label
        const strictMatch = STYLE_PRESETS.find(p => p.value === normalizedStyle || p.label === normalizedStyle);
        if (strictMatch) return strictMatch.label;

        // Try fuzzy match
        const fuzzyMatch = STYLE_PRESETS.find(p => normalizedStyle.includes(p.value) || p.value.includes(normalizedStyle));
        if (fuzzyMatch) return fuzzyMatch.label;

        // Fallback for custom styles
        // Check for "Manga", "Cinematic" etc keywords if needed, but for now fallback is fine
        return "自定义风格";
    };

    const styleLabel = getStyleLabel();
    const totalDuration = getTotalDuration(
        calculateProjectTimeline(
            panels.map((panel) => ({
                order: panel.order,
                rhythmTag: panel.rhythmTag,
                videoDuration: panel.videoDuration ?? null,
            }))
        )
    );

    return (
        <div className="flex items-center gap-4 min-w-0">
            <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                    <ImageIcon className="h-5 w-5 text-primary" />
                </div>
                <div className="flex flex-col">
                    <h1 className="text-sm font-semibold leading-none">创作工坊</h1>
                </div>
            </div>

            {project && (
                <>
                    <Separator orientation="vertical" className="h-6" />
                    <ComicModeBadge mode={project.comicMode} size="sm" />
                    {styleLabel && (
                        <Badge
                            variant="secondary"
                            className="gap-1 h-6 font-normal bg-muted/50"
                            title={project.imageStyle || undefined}
                        >
                            {styleLabel}
                        </Badge>
                    )}
                </>
            )}

            {panels.length > 0 && (
                <div className="hidden md:flex items-center gap-2 ml-2">
                    <Badge
                        variant="secondary"
                        className="gap-1 h-6 font-normal bg-muted/50 cursor-help"
                        title={`预计总时长: ${formatTime(totalDuration)}`}
                    >
                        <Clock className="h-3 w-3" />
                        {formatTime(totalDuration)}
                    </Badge>
                    <Badge
                        variant="secondary"
                        className="gap-1 h-6 font-normal bg-muted/50 cursor-help"
                        title={`已生成 ${generatedCount} 张图片 / 共 ${panels.length} 个分镜`}
                    >
                        {generatedCount}/{panels.length} 图
                    </Badge>
                    <Badge
                        variant="secondary"
                        className="gap-1 h-6 font-normal bg-muted/50 cursor-help"
                        title={`已生成配音的分镜数: ${panelsWithAudio}`}
                    >
                        <Mic className="h-3 w-3" />
                        {panelsWithAudio}
                    </Badge>
                    <Badge
                        variant="secondary"
                        className="gap-1 h-6 font-normal bg-muted/50 cursor-help"
                        title={`已生成音效的分镜数: ${panelsWithSfx}`}
                    >
                        <Volume2 className="h-3 w-3" />
                        {panelsWithSfx}
                    </Badge>
                    <Badge
                        variant="secondary"
                        className="gap-1 h-6 font-normal bg-muted/50 cursor-help"
                        title={`已生成视频的分镜数: ${panelsWithVideo}`}
                    >
                        <Video className="h-3 w-3" />
                        {panelsWithVideo}
                    </Badge>
                </div>
            )}
        </div>
    );
}
