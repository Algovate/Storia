"use client";

import { FileText } from "lucide-react";
import type { Panel } from "@/types/episode";

import { NarrativeContentSection } from "./sections/NarrativeContentSection";

interface ScriptTabProps {
    panel: Panel;
    onPanelChange: (field: string, value: string, targetPanelId?: string) => void;
}

export function ScriptTab({
    panel,
    onPanelChange,
}: ScriptTabProps) {
    return (
        <div className="h-full flex flex-col pt-2">
            <div className="px-3 pb-4 shrink-0">
                {/* Header */}
                <div className="flex items-center gap-2 mb-4 text-xs text-muted-foreground">
                    <FileText className="h-3.5 w-3.5" />
                    <span>台词与旁白</span>
                </div>

                <NarrativeContentSection panel={panel} onPanelChange={onPanelChange} />
            </div>
        </div>
    );
}
