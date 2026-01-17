
"use client";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Zap, Trees, Footprints, MousePointer, Layers, Heart, Download } from "lucide-react";
import { EnhancedSoundEffect, SFXCategory } from "@/lib/audio/sfxCategories";
import SFXPreviewPlayer from "@/components/episode/sound/SFXPreviewPlayer";
import { cn } from "@/lib/infra/utils";

const CATEGORY_ICONS: Record<SFXCategory, React.ElementType> = {
    impact: Zap,
    environment: Trees,
    foley: Footprints,
    ui: MousePointer,
    transition: Layers,
    emotion: Heart,
};

const CATEGORY_COLORS: Record<SFXCategory, string> = {
    impact: "text-orange-500 bg-orange-500/10 border-orange-200/20",
    environment: "text-green-500 bg-green-500/10 border-green-200/20",
    foley: "text-amber-500 bg-amber-500/10 border-amber-200/20",
    ui: "text-blue-500 bg-blue-500/10 border-blue-200/20",
    transition: "text-purple-500 bg-purple-500/10 border-purple-200/20",
    emotion: "text-pink-500 bg-pink-500/10 border-pink-200/20",
};

interface SFXCardProps {
    sfx: EnhancedSoundEffect & { status?: string };
    onPlay?: (id: string, isPlaying: boolean) => void;
    isPlaying?: boolean;
}

export function SFXCard({ sfx, onPlay, isPlaying }: SFXCardProps) {
    const Icon = CATEGORY_ICONS[sfx.category] || Zap;
    const colorClass = CATEGORY_COLORS[sfx.category] || "text-gray-500 bg-gray-500/10";

    const isMissing = sfx.status === 'missing';

    return (
        <div className={cn(
            "group relative flex flex-col justify-between rounded-xl border bg-card p-4 transition-all hover:shadow-lg",
            isMissing && "opacity-60 grayscale"
        )}>
            {/* Header: Icon & Category */}
            <div className="flex items-start justify-between mb-3">
                <div className={cn("p-2 rounded-lg", colorClass)}>
                    <Icon className="w-5 h-5" />
                </div>
                {isMissing ? (
                    <Badge variant="error" className="text-[10px] h-5">缺失</Badge>
                ) : (
                    <Badge variant="outline" className="text-[10px] h-5 opacity-50">.MP3</Badge>
                )}
            </div>

            {/* Info */}
            <div className="space-y-1 mb-4">
                <h3 className="font-semibold leading-tight line-clamp-1" title={sfx.name}>
                    {sfx.name}
                </h3>
                <p className="text-xs text-muted-foreground line-clamp-1" title={sfx.nameEn}>
                    {sfx.nameEn || sfx.filename}
                </p>
            </div>

            {/* Waveform Visualization (Fake) */}
            <div className="h-8 flex items-center gap-0.5 opacity-20 mb-4 overflow-hidden">
                {Array.from({ length: 20 }).map((_, i) => (
                    <div
                        key={i}
                        className="flex-1 bg-foreground rounded-full transition-all duration-300"
                        style={{
                            height: isPlaying ? `${Math.random() * 100}%` : '20%',
                            animation: isPlaying ? `pulse 0.5s infinite ${i * 0.05}s` : 'none'
                        }}
                    />
                ))}
            </div>

            {/* Footer: Player Action */}
            <div className="mt-auto">
                {isMissing ? (
                    <Button variant="outline" size="sm" className="w-full text-xs" disabled>
                        <Download className="w-3 h-3 mr-2" />
                        需要同步
                    </Button>
                ) : (
                    <div className="relative z-10">
                        <SFXPreviewPlayer
                            sfx={sfx}
                            compact={false}
                            className="bg-transparent border-0 p-0"
                            onPlayStateChange={(playing) => onPlay?.(sfx.id, playing)}
                        />
                    </div>
                )}
            </div>

            {/* Background Hover Effect */}
            <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity rounded-xl pointer-events-none" />
        </div>
    );
}
