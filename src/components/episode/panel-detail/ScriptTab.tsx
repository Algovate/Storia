"use client";

import { FileText } from "lucide-react";
import type { Panel } from "@/types/episode";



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
                <div className="text-sm text-muted-foreground">对白编辑已移至配音脚本视图</div>
            </div>
        </div>
    );
}
