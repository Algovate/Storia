import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { Panel } from "@/types/episode";
import { FrameDisplay } from "./FrameDisplay";

interface StartFrameSectionProps {
    panel: Panel;
    onStartFrameChange?: (url: string | null) => void;
    onPreviewImageChange?: (url: string | null) => void;
}

export function StartFrameSection({
    panel,
    onStartFrameChange,
    onPreviewImageChange,
}: StartFrameSectionProps) {
    const [isExpanded, setIsExpanded] = useState(true);

    if (!panel.imageUrl) {
        return null;
    }

    return (
        <div className="space-y-2">
            <div
                className="flex items-center justify-between rounded-md border border-border/60 bg-muted/30 px-2.5 py-1.5"
            >
                <div
                    className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground/90 cursor-pointer select-none flex-1"
                    onClick={() => setIsExpanded(!isExpanded)}
                >
                    <div className="h-3 w-0.5 rounded-full bg-blue-500" />
                    {isExpanded ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
                    起始帧
                </div>
            </div>

            {isExpanded && (
                <div className="space-y-3 p-2.5 rounded-md border border-border/60 bg-muted/10 animate-in fade-in slide-in-from-top-2 duration-200">
                    <div className="rounded-md border border-border/60 bg-background/50 overflow-hidden shadow-sm hover:shadow-md transition-all">
                        <div className="flex gap-3 p-2.5">
                            <div
                                className="relative group shrink-0 cursor-pointer"
                                onClick={() => onPreviewImageChange?.(panel.imageUrl)}
                            >
                                <div className="w-40">
                                    <FrameDisplay
                                        imageUrl={panel.imageUrl}
                                        alt="Start frame"
                                        onPreview={onPreviewImageChange}
                                        onRemove={onStartFrameChange ? () => onStartFrameChange(null) : undefined}
                                    />
                                </div>
                            </div>
                            <div className="flex-1 flex items-center">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-semibold text-foreground">起始帧</span>
                                        <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded">0%</span>
                                    </div>
                                    <p className="text-xs text-muted-foreground">点击缩略图可在中央大图查看</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
