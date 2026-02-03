import { Badge } from "@/components/ui";
import { Link as LinkIcon, ChevronDown, ChevronRight } from "lucide-react";
import { parseStringArray } from "../../utils";
import type { Panel } from "@/types/episode";

interface ContextStoryProps {
    panel: Panel;
    storySummary: string | null | undefined;
}

export function ContextStory({ panel, storySummary }: ContextStoryProps) {
    const scene = panel.scene;

    return (
        <div className="space-y-4 pl-1 animate-in slide-in-from-top-1 duration-200">
            {/* Emotion & Rhythm */}
            <div className="grid grid-cols-2 gap-4">
                <div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1.5">情绪</div>
                    <div className="flex items-center gap-2 min-h-[24px]">
                        {panel.emotion ? (
                            <Badge variant="outline" className="text-xs font-normal bg-background/50">
                                {panel.emotion}
                            </Badge>
                        ) : (
                            <span className="text-xs text-muted-foreground/50">-</span>
                        )}
                    </div>
                </div>
                <div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1.5">节奏</div>
                    <div className="flex items-center gap-2 min-h-[24px]">
                        {panel.rhythmTag ? (
                            <Badge variant="outline" className="text-xs font-normal bg-background/50">
                                {panel.rhythmTag}
                            </Badge>
                        ) : (
                            <span className="text-xs text-muted-foreground/50">-</span>
                        )}
                    </div>
                </div>
            </div>

            {/* Mood Description */}
            {scene?.mood && (
                <div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1.5">氛围</div>
                    <p className="text-xs text-muted-foreground leading-relaxed bg-muted/20 p-2 rounded-md">
                        {scene.mood}
                    </p>
                </div>
            )}

            {/* Scene Description */}
            {scene?.description && (
                <div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1.5">剧情描述</div>
                    <p className="text-xs text-foreground/80 leading-relaxed">
                        {scene.description}
                    </p>
                </div>
            )}

            {/* Story Summary */}
            {storySummary && (
                <div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1.5">故事背景</div>
                    <div className="text-xs text-muted-foreground leading-relaxed bg-muted/20 p-2 rounded-md max-h-24 overflow-y-auto custom-scrollbar">
                        {storySummary}
                    </div>
                </div>
            )}

            {/* Traceability (Source) */}
            {(scene?.evidenceRefs || scene?.sceneReason || scene?.evidenceNote) && (
                <div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1.5 flex items-center gap-1">
                        <LinkIcon className="h-3 w-3" />
                        来源追溯
                    </div>
                    <div className="space-y-2">
                        {scene.evidenceRefs && (
                            <div className="text-xs bg-amber-500/5 border border-amber-500/10 rounded-md p-2">
                                <span className="text-[10px] text-amber-600/70 block mb-0.5 font-medium uppercase">参考</span>
                                <span className="text-amber-900/70 dark:text-amber-100/70 block leading-relaxed">
                                    {parseStringArray(scene.evidenceRefs).join(' ')}
                                </span>
                            </div>
                        )}
                        {scene.evidenceNote && (
                            <div className="text-xs text-muted-foreground">
                                <span className="text-[10px] opacity-70 block mb-0.5">备注</span>
                                {scene.evidenceNote}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
