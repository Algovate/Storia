"use client";

import Image from "next/image";
import { cn } from "@/lib/infra/utils";
import type { Panel, Character, EpisodeItem, Scene, EpisodeLocation } from "@/types/episode";
import { ImageIcon, Mic, Video, Volume2, Clock, User, Package, MapPin, Film } from "lucide-react";
import { AudioGuard } from "@/components/common/AudioGuard";

interface PanelListItemProps {
    panel: Panel & { scene?: (Scene & { episodeLocation?: EpisodeLocation | null }) | null };
    index: number;
    isSelected: boolean;
    onClick: () => void;
    aspectRatio?: string;
    characters?: Character[];
    items?: EpisodeItem[];
    onInspectCharacter?: (charId: string) => void;
    onInspectItem?: (itemId: string) => void;
}

export function PanelListItem({
    panel,
    index,
    isSelected,
    onClick,
    aspectRatio = "16/9",
    characters = [],
    items = [],
    onInspectCharacter,
    onInspectItem
}: PanelListItemProps) {
    // Determine aspect ratio for the thumbnail container
    const ratio = aspectRatio.includes(":") ? aspectRatio.replace(":", "/") : aspectRatio;

    const hasImage = !!panel.imageUrl;
    const hasAudio = !!panel.audioUrl;
    const hasVideo = !!panel.videoUrl;

    // Parse characters on screen - use same logic as ContextSummaryCard
    const parseStringArray = (raw?: string | null): string[] => {
        if (!raw) return [];
        try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                return parsed.map((item) => String(item).trim()).filter(Boolean);
            }
        } catch {
            // Fall back to loose parsing below.
        }
        return raw
            .split(/[\n,，、]/)
            .map((item) => item.trim())
            .filter(Boolean);
    };

    const matchedCharacters = (() => {
        if (!panel.charactersOnScreen || !characters.length) return [];
        // Parse using the same logic as ContextSummaryCard
        const names = parseStringArray(panel.charactersOnScreen);
        // Match by exact name first (same as ContextSummaryCard), then fallback to case-insensitive
        return names.map(name => {
            // First try exact match
            let match = characters.find(c => c.name === name);
            // If no exact match, try case-insensitive match as fallback
            if (!match) {
                match = characters.find(c => c.name.toLowerCase() === name.toLowerCase());
            }
            return match;
        }).filter((c): c is Character => !!c);
    })();

    // Get panel items - use panel.items if available, otherwise fallback to empty array
    const panelItems = panel.items && Array.isArray(panel.items) && panel.items.length > 0 
        ? panel.items 
        : [];

    // Check for SFX presence (similar logic to PanelPreviewCard)
    const hasSfx = (() => {
        try {
            if (!panel.soundDesignSpec) return false;
            const spec = typeof panel.soundDesignSpec === 'string' ? JSON.parse(panel.soundDesignSpec) : panel.soundDesignSpec;
                            return (spec.bgm?.trackId && spec.bgm.action === 'start') || spec.soundEffects?.some((s: { trackId?: string }) => s.trackId);
        } catch {
            return false;
        }
    })();

    return (
        <div
            onClick={onClick}
            className={cn(
                "group flex gap-3 p-3 rounded-lg cursor-pointer border transition-all hover:bg-muted/50",
                isSelected
                    ? "bg-muted/60 border-primary/50 shadow-sm ring-1 ring-primary/20"
                    : "bg-background border-border/40 hover:border-border/80"
            )}
        >
            {/* Header / ID (Mobile or small screens might need this) */}
            <div className="shrink-0 flex flex-col gap-2">
                <div className="flex items-center justify-center h-6 w-6 rounded-full bg-muted text-[10px] font-medium text-muted-foreground border">
                    {index + 1}
                </div>
            </div>

            {/* Thumbnail */}
            <div
                className="shrink-0 relative w-32 bg-muted/20 rounded-md overflow-hidden border border-border/20"
                style={{ aspectRatio: ratio }}
            >
                {panel.imageUrl ? (
                    <Image
                        src={panel.imageUrl}
                        alt={`Panel ${index + 1}`}
                        fill
                        className="object-cover"
                        sizes="128px"
                    />
                ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-muted-foreground/30">
                        <ImageIcon className="h-6 w-6" />
                    </div>
                )}

                {/* Duration Badge */}
                <div className="absolute bottom-1 right-1 px-1 py-0.5 bg-black/70 text-white text-[9px] rounded flex items-center gap-0.5">
                    <Clock className="h-2.5 w-2.5" />
                    <span>{((panel.videoDuration || panel.targetVideoDuration || 5)).toFixed(1)}s</span>
                </div>
            </div>

            {/* Content Content */}
            <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                {/* Script Info */}
                <div className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 text-sm">
                    {panel.action && (
                        <>
                            <span className="text-muted-foreground dark:text-muted-foreground/90 text-xs font-medium w-8 shrink-0 pt-0.5">动作</span>
                            <span className="text-foreground/90 dark:text-foreground leading-tighter line-clamp-2">{panel.action}</span>
                        </>
                    )}
                    {panel.dialogue && (
                        <>
                            <span className="text-muted-foreground dark:text-muted-foreground/90 text-xs font-medium w-8 shrink-0 pt-0.5">对白</span>
                            <span className="text-foreground/90 dark:text-foreground leading-tighter line-clamp-2">{panel.dialogue}</span>
                        </>
                    )}
                    {panel.narration && (
                        <>
                            <span className="text-muted-foreground dark:text-muted-foreground/90 text-xs font-medium w-8 shrink-0 pt-0.5">旁白</span>
                            <span className="text-foreground/90 dark:text-foreground italic leading-tighter line-clamp-2">{panel.narration}</span>
                        </>
                    )}
                </div>

                {/* Character & Item References */}
                {(matchedCharacters.length > 0 || panelItems.length > 0 || panel.scene) && (
                    <div className="flex flex-wrap gap-1.5 mt-1">
                        {/* Scene */}
                        {panel.scene && (
                            <div
                                className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] border bg-cyan-500/10 text-cyan-600 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800"
                                title={panel.scene.description}
                            >
                                <Film className="h-3 w-3" />
                                <span className="max-w-[80px] truncate">{panel.scene.name || `场景 #${panel.scene.order + 1}`}</span>
                            </div>
                        )}

                        {/* Location */}
                        {panel.scene?.episodeLocation && (
                            <div
                                className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] border bg-teal-500/10 text-teal-600 dark:text-teal-300 border-teal-200 dark:border-teal-800"
                                title={panel.scene.episodeLocation.description || panel.scene.episodeLocation.setting || undefined}
                            >
                                <MapPin className="h-3 w-3" />
                                <span className="max-w-[80px] truncate">{panel.scene.episodeLocation.name}</span>
                            </div>
                        )}

                        {/* Characters */}
                        {matchedCharacters.length > 0 && matchedCharacters.map(char => {
                            const hasRefImage = char.referenceImages && char.referenceImages.length > 0;
                            const isConfirmed = hasRefImage && char.referenceImages?.some(img => img.isConfirmed);
                            return (
                                <div
                                    key={char.id}
                                    className={cn(
                                        "flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] border transition-colors cursor-pointer",
                                        isConfirmed
                                            ? "bg-green-500/10 text-green-600 dark:text-green-300 border-green-200 dark:border-green-800"
                                            : (hasRefImage
                                                ? "bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                                                : "bg-muted text-muted-foreground border-border")
                                    )}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        if (onInspectCharacter) {
                                            onInspectCharacter(char.id);
                                        }
                                    }}
                                    title={char.name}
                                >
                                    <User className="h-3 w-3" />
                                    <span className="max-w-[60px] truncate">{char.name}</span>
                                </div>
                            );
                        })}

                        {/* Items */}
                        {panelItems.length > 0 && panelItems.map(item => {
                            const hasRefImage = !!item.imageUrl;
                            const isConfirmed = hasRefImage && item.isConfirmed;
                            return (
                                <div
                                    key={item.id}
                                    className={cn(
                                        "flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] border transition-colors cursor-pointer",
                                        isConfirmed
                                            ? "bg-green-500/10 text-green-600 dark:text-green-300 border-green-200 dark:border-green-800"
                                            : (hasRefImage
                                                ? "bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                                                : "bg-muted text-muted-foreground border-border")
                                    )}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        if (onInspectItem) {
                                            onInspectItem(item.id);
                                        }
                                    }}
                                    title={item.name}
                                >
                                    <Package className="h-3 w-3" />
                                    <span className="max-w-[60px] truncate">{item.name}</span>
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* Meta / Badges */}
                <div className="mt-auto pt-2 flex items-center gap-2">
                    {/* Status Indicators */}
                    <div className="flex gap-1">
                        <div className={cn("p-1 rounded bg-muted/50", hasImage && "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400")}>
                            <ImageIcon className="h-3 w-3" />
                        </div>
                        {/* Audio indicators - Only show when audio is enabled */}
                        <AudioGuard>
                            <div className={cn("p-1 rounded bg-muted/50", hasAudio && "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400")}>
                                <Mic className="h-3 w-3" />
                            </div>
                            <div className={cn("p-1 rounded bg-muted/50", hasSfx && "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400")}>
                                <Volume2 className="h-3 w-3" />
                            </div>
                        </AudioGuard>
                        <div className={cn("p-1 rounded bg-muted/50", hasVideo && "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400")}>
                            <Video className="h-3 w-3" />
                        </div>
                    </div>

                    {/* Shot Info */}
                    <div className="ml-auto flex items-center gap-2 text-[10px] text-muted-foreground dark:text-muted-foreground/90">
                        {(panel.cameraType || panel.cameraAngle) && (
                            <div className="px-1.5 py-0.5 rounded border bg-background/50 dark:bg-background/70">
                                {[panel.cameraType, panel.cameraAngle].filter(Boolean).join(" · ")}
                            </div>
                        )}
                        {panel.transitionType && (
                            <div className="px-1.5 py-0.5 rounded border bg-background/50 dark:bg-background/70 uppercase">
                                {panel.transitionType}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
