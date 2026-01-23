"use client";

import { Film } from "lucide-react";
import { Card, CardContent, Badge } from "@/components/ui";
import type { Panel } from "@/types/episode";

interface SceneInfoSectionProps {
    panel: Panel;
}

export function SceneInfoSection({ panel }: SceneInfoSectionProps) {
    const scene = panel.scene;
    
    if (!scene) {
        return null;
    }

    const hasContent = scene.name || scene.description || scene.mood || scene.sceneReason;
    if (!hasContent) {
        return null;
    }

    return (
        <Card className="border-border/50 bg-gradient-to-br from-blue-50/50 to-purple-50/30 dark:from-blue-950/20 dark:to-purple-950/10">
            <CardContent className="p-4 space-y-3">
                <div className="flex items-center gap-2 mb-2">
                    <Film className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <h4 className="text-xs font-semibold text-foreground">场景详情</h4>
                </div>

                {scene.name && (
                    <div>
                        <div className="text-[10px] font-medium text-muted-foreground mb-1">场景名称</div>
                        <div className="text-xs font-medium">{scene.name}</div>
                    </div>
                )}

                {scene.description && (
                    <div>
                        <div className="text-[10px] font-medium text-muted-foreground mb-1">场景描述</div>
                        <div className="text-xs text-muted-foreground leading-relaxed whitespace-pre-wrap">
                            {scene.description}
                        </div>
                    </div>
                )}

                {scene.mood && (
                    <div className="flex items-center gap-3 flex-wrap">
                        <div className="flex items-center gap-1.5">
                            <span className="text-[10px] text-muted-foreground">氛围:</span>
                            <Badge variant="secondary" className="text-[10px] px-2 py-0 h-5">
                                {scene.mood}
                            </Badge>
                        </div>
                    </div>
                )}

                {scene.sceneReason && (
                    <div className="pt-2 border-t border-border/30">
                        <div className="text-[10px] font-medium text-muted-foreground mb-1">场景理由</div>
                        <div className="text-xs text-muted-foreground leading-relaxed">
                            {scene.sceneReason}
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
