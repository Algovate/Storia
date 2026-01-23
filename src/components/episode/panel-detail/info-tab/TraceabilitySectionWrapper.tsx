"use client";

import { Link as LinkIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui";
import { TraceabilitySection } from "../sections/TraceabilitySection";
import type { Panel } from "@/types/episode";

interface TraceabilitySectionWrapperProps {
    panel: Panel;
    onPanelChange: (field: string, value: string) => void;
}

export function TraceabilitySectionWrapper({ panel, onPanelChange }: TraceabilitySectionWrapperProps) {
    return (
        <Card className="border-border/50">
            <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-3">
                    <LinkIcon className="h-4 w-4 text-muted-foreground" />
                    <h4 className="text-xs font-semibold text-foreground">来源与理由</h4>
                </div>
                <TraceabilitySection panel={panel} onPanelChange={onPanelChange} />
            </CardContent>
        </Card>
    );
}
