import { Badge } from "@/components/ui";


import { parseEvidenceRefs, formatRhythmTag } from "../../utils";
import { formatEmotionLabel } from "@/lib/panels/utils";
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
                                {formatEmotionLabel(panel.emotion)}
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
                                {formatRhythmTag(panel.rhythmTag)}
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




        </div>
    );
}
