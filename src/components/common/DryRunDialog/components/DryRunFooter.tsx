import { Button } from "@/components/ui/Button";
import { Settings2, Wand2 } from "lucide-react";
import type { DryRunResult } from '../types';
import { LABELS } from '../constants';

interface DryRunFooterProps {
    data: DryRunResult;
    onRun?: () => void;
    onCancel: () => void;
}

export function DryRunFooter({ data, onRun, onCancel }: DryRunFooterProps) {
    return (
        <div className="mt-6 border-t pt-4 flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-muted rounded-full">
                    <Settings2 className="w-3.5 h-3.5" />
                    <span className="opacity-70">{LABELS.TARGET_MODEL}</span>
                    <code className="font-mono font-medium">{data.model || "N/A"}</code>
                </div>
                {data.aspectRatio && (
                    <div className="flex items-center gap-1.5 px-3 py-1.5 bg-muted rounded-full">
                        <span className="opacity-70">{LABELS.ASPECT_RATIO}</span>
                        <code className="font-mono font-medium">{data.aspectRatio}</code>
                    </div>
                )}
            </div>
            <div className="flex items-center gap-2">
                <Button variant="ghost" onClick={onCancel}>
                    {LABELS.CANCEL}
                </Button>
                {onRun && (
                    <Button onClick={onRun} className="gap-2 min-w-[120px]">
                        <Wand2 className="w-4 h-4" />
                        {LABELS.GENERATE}
                    </Button>
                )}
            </div>
        </div>
    );
}
