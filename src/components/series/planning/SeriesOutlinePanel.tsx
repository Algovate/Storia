"use client";

import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui";
import { useSeriesOutline } from "@/hooks/useSeriesOutline";

interface SeriesOutlinePanelProps {
    seriesId: string;
}

export function SeriesOutlinePanel({ seriesId }: SeriesOutlinePanelProps) {
    const {
        outline,
        isLoading,
        isSaving,
        updateOutline,
        saveOutline,
    } = useSeriesOutline({ seriesId });

    if (isLoading) {
        return (
            <div className="flex justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        );
    }

    return (
        <div className="space-y-6 max-w-4xl">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Logline */}
                <div className="space-y-2 md:col-span-2">
                    <label className="text-sm font-medium">Logline (一句话概念)</label>
                    <input
                        type="text"
                        placeholder="e.g. A young wizard discovers his heritage..."
                        value={outline.logline}
                        onChange={(e) => updateOutline("logline", e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-input bg-background"
                    />
                    <p className="text-xs text-muted-foreground">The core concept of your series in one sentence.</p>
                </div>

                {/* Genre */}
                <div className="space-y-2">
                    <label className="text-sm font-medium">Genre (类型)</label>
                    <input
                        type="text"
                        placeholder="e.g. Sci-Fi, Mystery"
                        value={outline.genre}
                        onChange={(e) => updateOutline("genre", e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-input bg-background"
                    />
                </div>

                {/* Target Length */}
                <div className="space-y-2">
                    <label className="text-sm font-medium">Target Episodes (目标集数)</label>
                    <input
                        type="number"
                        placeholder="e.g. 8"
                        value={outline.targetLength || ""}
                        onChange={(e) => updateOutline("targetLength", parseInt(e.target.value) || undefined)}
                        className="w-full px-3 py-2 rounded-lg border border-input bg-background"
                    />
                </div>

                {/* Raw Outline */}
                <div className="space-y-2 md:col-span-2">
                    <label className="text-sm font-medium">Series Outline (全系列大纲)</label>
                    <textarea
                        placeholder="Detailed plot outline for the entire series..."
                        value={outline.rawOutline}
                        onChange={(e) => updateOutline("rawOutline", e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-input bg-background min-h-[300px] font-mono text-sm"
                    />
                    <p className="text-xs text-muted-foreground">
                        Provide a detailed summary. This will be used by AI to generate episode breakdowns.
                    </p>
                </div>
            </div>

            <div className="flex justify-end pt-4 border-t">
                <Button onClick={saveOutline} disabled={isSaving || !outline.logline}>
                    {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                    Save Outline
                </Button>
            </div>
        </div>
    );
}
