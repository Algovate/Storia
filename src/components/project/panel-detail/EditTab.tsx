"use client";

import { Textarea } from "@/components/ui";
import { Camera } from "lucide-react";
import type { Panel } from "@/types/project";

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
    return (
        <div className="space-y-3 pb-12">
            {/* Action description - Highlighted as primary input */}
            <div className="space-y-1.5">
                <label className="text-xs font-semibold flex items-center gap-1.5 text-foreground">
                    <Camera className="h-3.5 w-3.5 text-primary" />
                    动作描述
                </label>
                <Textarea
                    value={panel.action || ""}
                    onChange={(e) => onPanelChange("action", e.target.value)}
                    placeholder="描述画面内容，例如：一个男人站在雨中，神情忧郁..."
                    className="min-h-[56px] text-sm resize-none bg-background border-input focus:ring-1 focus:ring-primary/20 transition-all shadow-sm"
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
