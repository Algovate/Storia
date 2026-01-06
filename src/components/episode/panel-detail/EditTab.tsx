"use client";

import { Textarea, Button } from "@/components/ui";
import { Camera, Wand2, Loader2 } from "lucide-react";
import type { Panel } from "@/types/episode";
import { useActionExpansion } from "@/hooks/panels/useActionExpansion";

// Extracted sub-components
import { VisualPropertiesSection } from "./edit-tab/VisualPropertiesSection";
import { NarrativeContentSection } from "./edit-tab/NarrativeContentSection";
import { TraceabilitySection } from "./edit-tab/TraceabilitySection";

interface EditTabProps {
    panel: Panel;
    onPanelChange: (field: string, value: string) => void;
}

export function EditTab({
    panel,
    onPanelChange,
}: EditTabProps) {
    const { expandAction, isExpanding } = useActionExpansion({
        episodeId: panel.episodeId,
        panelId: panel.id,
        onSuccess: (newAction) => onPanelChange("action", newAction),
    });

    return (
        <div className="space-y-3 pb-12">
            {/* Action description - Highlighted as primary input */}
            <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold flex items-center gap-1.5 text-foreground">
                        <Camera className="h-3.5 w-3.5 text-primary" />
                        动作描述
                        <span className="text-[10px] font-normal text-muted-foreground ml-2">
                            {panel.action?.length || 0} 字
                        </span>
                    </label>
                    <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-[10px] text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                        onClick={expandAction}
                        disabled={isExpanding || !panel.action}
                        title="智能生成画面细节"
                    >
                        {isExpanding ? (
                            <Loader2 className="h-3 w-3 animate-spin mr-1" />
                        ) : (
                            <Wand2 className="h-3 w-3 mr-1" />
                        )}
                        {isExpanding ? "增强中..." : "细节增强"}
                    </Button>
                </div>
                <Textarea
                    value={panel.action || ""}
                    onChange={(e) => onPanelChange("action", e.target.value)}
                    placeholder="描述画面内容，例如：一个男人站在雨中，神情忧郁..."
                    className="min-h-[160px] text-sm bg-background border-input focus:ring-1 focus:ring-primary/20 transition-all shadow-sm"
                />
            </div>

            {/* Visual Properties: Camera, Angle, Emotion, Rhythm */}
            <VisualPropertiesSection panel={panel} onPanelChange={onPanelChange} />

            {/* Narrative: Dialogue, Narration */}
            <NarrativeContentSection panel={panel} onPanelChange={onPanelChange} />

            {/* Traceability & Constraints */}
            <TraceabilitySection panel={panel} onPanelChange={onPanelChange} />
        </div>
    );
}
