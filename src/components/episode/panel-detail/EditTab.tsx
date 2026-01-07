"use client";

import { Textarea, Button, Badge } from "@/components/ui";
import { Camera, Wand2, Loader2, Link as LinkIcon, AlertCircle } from "lucide-react";
import type { Panel } from "@/types/episode";
import type { ContinuationChainContext } from "@/types/chain";
import { useActionExpansion } from "@/hooks/panels/useActionExpansion";

// Extracted sub-components
import { VisualPropertiesSection } from "./edit-tab/VisualPropertiesSection";
import { NarrativeContentSection } from "./edit-tab/NarrativeContentSection";
import { TraceabilitySection } from "./edit-tab/TraceabilitySection";

interface EditTabProps {
    panel: Panel;
    onPanelChange: (field: string, value: string, targetPanelId?: string) => void;
    chainContext?: ContinuationChainContext | null;
}

export function EditTab({
    panel,
    onPanelChange,
    chainContext,
}: EditTabProps) {
    const { expandAction, isExpanding } = useActionExpansion({
        episodeId: panel.episodeId,
        panelId: panel.id,
        onSuccess: (newAction) => onPanelChange("action", newAction),
    });

    // Determine effective action and target for updates
    const isChainMember = chainContext?.isInChain && !chainContext.isChainHead;
    const effectiveAction = isChainMember
        ? (chainContext?.chainHeadAction || "")
        : (panel.action || "");

    // If we are a chain member, we update the head. If we are head or normal, we update self (undefined targetId)
    // Actually, if we are chain head, updating self is correct.
    const updateTargetId = isChainMember ? (chainContext?.chainHeadId || undefined) : undefined;

    return (
        <div className="space-y-3 pb-12">
            {/* Action description - Highlighted as primary input */}
            <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <label className="text-xs font-semibold flex items-center gap-1.5 text-foreground">
                            <Camera className="h-3.5 w-3.5 text-primary" />
                            动作描述
                            <span className="text-[10px] font-normal text-muted-foreground ml-1">
                                {effectiveAction.length || 0} 字
                            </span>
                        </label>
                        {isChainMember && (
                            <div className="flex items-center gap-1 text-[10px] text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/30 px-1.5 py-0.5 rounded border border-indigo-100 dark:border-indigo-900/50">
                                <LinkIcon className="h-3 w-3" />
                                <span>已同步 (#{chainContext?.chainHeadIndex !== undefined ? chainContext.chainHeadIndex + 1 : "?"})</span>
                            </div>
                        )}
                    </div>
                    <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-[10px] text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                        onClick={expandAction}
                        disabled={isExpanding || !effectiveAction}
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
                    value={effectiveAction}
                    onChange={(e) => onPanelChange("action", e.target.value, updateTargetId)}
                    placeholder="描述画面内容，例如：一个男人站在雨中，神情忧郁..."
                    className={`min-h-[160px] text-sm bg-background border-input focus:ring-1 focus:ring-primary/20 transition-all shadow-sm ${isChainMember ? "border-indigo-200 focus:border-indigo-400 focus:ring-indigo-200" : ""
                        }`}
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
