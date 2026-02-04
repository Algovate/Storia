import React from "react";
import { MapPin, Palette, Image as ImageIcon } from "lucide-react";
import type { EpisodeLocation, SeriesLocation } from "@/types/episode";

interface BaseLocationInfoProps {
    location: EpisodeLocation | SeriesLocation;
    mode?: 'compact' | 'full';
}

/**
 * Shared location information display component
 * Used by both Episode-level and Series-level location detail views
 */
export function BaseLocationInfo({
    location,
    mode = 'full'
}: BaseLocationInfoProps) {
    // Type guard helpers for Series-only properties
    const visualDescription = ('visualDescription' in location ? location.visualDescription : undefined) as string | undefined;
    const atmosphere = ('atmosphere' in location ? location.atmosphere : undefined) as string | undefined;
    const colors = ('colors' in location ? location.colors : undefined) as string | undefined;

    if (mode === 'compact') {
        return (
            <div className="space-y-2">
                {visualDescription && (
                    <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                            <ImageIcon className="w-3 h-3" />
                            <span className="text-[10px] font-bold uppercase tracking-wider">场景描述</span>
                        </div>
                        <p className="text-xs text-foreground/80 leading-relaxed bg-muted/10 p-2 rounded-md border border-border/30">
                            {visualDescription}
                        </p>
                    </div>
                )}
            </div>
        );
    }

    // Full mode
    return (
        <div className="space-y-4">
            {/* Visual Details */}
            <div className="space-y-3">
                {visualDescription && (
                    <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                            <ImageIcon className="w-3 h-3" />
                            <span className="text-[10px] font-bold uppercase tracking-wider">视觉描述</span>
                        </div>
                        <p className="text-xs text-foreground/80 leading-relaxed bg-muted/10 p-2 rounded-md border border-border/30">
                            {visualDescription}
                        </p>
                    </div>
                )}

                {atmosphere && (
                    <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                            <MapPin className="w-3 h-3" />
                            <span className="text-[10px] font-bold uppercase tracking-wider">氛围与情绪</span>
                        </div>
                        <p className="text-xs text-foreground/80 leading-relaxed bg-muted/10 p-2 rounded-md border border-border/30">
                            {atmosphere}
                        </p>
                    </div>
                )}
            </div>

            {/* Secondary Details */}
            {colors && (
                <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                        <Palette className="w-3 h-3" />
                        <span className="text-[10px] font-bold uppercase tracking-wider">主要色调</span>
                    </div>
                    <p className="text-xs text-foreground/80 leading-relaxed">{colors}</p>
                </div>
            )}
        </div>
    );
}
