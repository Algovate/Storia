"use client";

import { Textarea } from "@/components/ui";
import type { Panel } from "@/types/episode";
import { parseEvidenceRefs } from "../info-tab/utils";


// =============================================================================
// Component
// =============================================================================

interface TraceabilitySectionProps {
    panel: Panel;
    onPanelChange: (field: string, value: string) => void;
}

export function TraceabilitySection({
    panel,
    onPanelChange,
}: TraceabilitySectionProps) {
    return (
        <div className="space-y-2.5">
            <div className="space-y-0.5">
                <label className="text-xs font-medium text-muted-foreground">
                    来源证据
                </label>
                <Textarea
                    value={parseEvidenceRefs(panel.evidenceRefs).map(ref => `${ref.id}: ${ref.content}`).join("\n")}
                    onChange={(e) => {
                        const items = e.target.value.split("\n")
                            .map((line, idx) => {
                                const trimmed = line.trim();
                                if (!trimmed) return null;
                                const match = trimmed.match(/^(E\d+):\s*(.+)$/);
                                return match
                                    ? { id: match[1], content: match[2].trim() }
                                    : { id: `E${idx + 1}`, content: trimmed };
                            })
                            .filter(Boolean);
                        onPanelChange("evidenceRefs", items.length ? JSON.stringify(items) : "");
                    }}
                    placeholder="格式：E1: 实际原文内容...（每行一条，自动解析编号）"
                    className="min-h-[70px] text-sm resize-none bg-muted/20 focus:bg-background transition-all border-none focus:ring-1 focus:ring-primary/20"
                />
            </div>



            <div className="space-y-0.5">
                <label className="text-xs font-medium text-muted-foreground">
                    分镜理由
                </label>
                <Textarea
                    value={panel.shotReason || ""}
                    onChange={(e) => onPanelChange("shotReason", e.target.value)}
                    placeholder="例如：推进情节、建立情绪、视觉化关键动作..."
                    className="min-h-[60px] text-sm resize-none bg-muted/20 focus:bg-background transition-all border-none focus:ring-1 focus:ring-primary/20"
                />
            </div>
        </div>
    );
}
