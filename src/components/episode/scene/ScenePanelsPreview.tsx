"use client";

import { useRouter } from "next/navigation";
import Image from "next/image";
import { Film, ExternalLink, User, Package } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import type { Panel, Character, EpisodeItem } from "@/types/episode";
import { resolvePanelAudioUrl } from "@/lib/panels/audioUtils";
import { Button } from "@/components/ui";

interface ScenePanelsPreviewProps {
    panels: Panel[];
    episodeId?: string;
    sceneId?: string;
    maxVisible?: number;
    characters?: Character[];
    items?: EpisodeItem[];
    seriesId?: string | null;
    onInspectCharacter?: (characterId: string) => void;
    onInspectItem?: (itemId: string) => void;
}

export function ScenePanelsPreview({
    panels,
    episodeId,
    sceneId,
    maxVisible = 9,
    characters = [],
    items = [],
    seriesId,
    onInspectCharacter,
    onInspectItem,
}: ScenePanelsPreviewProps) {
    const router = useRouter();
    // Sort panels by order
    const sortedPanels = [...panels].sort((a, b) => {
        const orderA = a.order ?? 0;
        const orderB = b.order ?? 0;
        return orderA - orderB;
    });
    const visiblePanels = sortedPanels.slice(0, maxVisible);
    const remainingCount = sortedPanels.length - maxVisible;

    const handlePanelClick = (panel: Panel) => {
        if (!episodeId) return;
        const params = new URLSearchParams();
        params.set("panelId", panel.id);
        if (sceneId) {
            params.set("highlightScene", sceneId);
        }
        router.push(`/episodes/${episodeId}/panels?${params.toString()}`);
    };

    const handleViewAll = () => {
        if (!episodeId) return;
        const params = new URLSearchParams();
        if (sceneId) {
            params.set("highlightScene", sceneId);
        }
        router.push(`/episodes/${episodeId}/panels?${params.toString()}`);
    };

    if (sortedPanels.length === 0) {
        return null;
    }

    return (
        <div className="space-y-2 pt-2 border-t border-border/40">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="text-[9px] font-medium text-muted-foreground uppercase tracking-wider">
                    分镜 ({sortedPanels.length})
                </div>
                {remainingCount > 0 && (
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleViewAll}
                        className="h-5 px-1.5 text-[9px] text-primary hover:text-primary"
                    >
                        查看全部
                        <ExternalLink className="h-2.5 w-2.5 ml-0.5" />
                    </Button>
                )}
            </div>

            {/* Panels List */}
            <div className="flex flex-col gap-1.5">
                {visiblePanels.map((panel, idx) => (
                    <PanelListRow
                        key={panel.id}
                        panel={panel}
                        onClick={() => handlePanelClick(panel)}
                        characters={characters}
                        items={items}
                        onInspectCharacter={onInspectCharacter}
                        onInspectItem={onInspectItem}
                    />
                ))}
            </div>

            {remainingCount > 0 && (
                <div className="pt-1">
                    <button
                        onClick={handleViewAll}
                        className="w-full py-1.5 rounded-md bg-muted/10 border border-dashed border-border/40 hover:border-primary/40 hover:bg-muted/20 transition-colors flex items-center justify-center text-[10px] text-muted-foreground hover:text-primary"
                    >
                        显示其余 {remainingCount} 个分镜...
                    </button>
                </div>
            )}
        </div>
    );
}

interface PanelListRowProps {
    panel: Panel;
    onClick: () => void;
    characters?: Character[];
    items?: EpisodeItem[];
    onInspectCharacter?: (id: string) => void;
    onInspectItem?: (id: string) => void;
}

function PanelListRow({
    panel,
    onClick,
    characters = [],
    items = [],
    onInspectCharacter,
    onInspectItem
}: PanelListRowProps) {
    const hasImage = !!panel.imageUrl;
    const hasAudio = !!resolvePanelAudioUrl(panel);
    const hasVideo = !!panel.videoUrl;

    // Parse characters on screen - use same logic as PanelListItem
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
        // Parse using the same logic as PanelListItem
        const names = parseStringArray(panel.charactersOnScreen);
        // Match by exact name first, then fallback to case-insensitive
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

    return (
        <div
            onClick={onClick}
            className={cn(
                "group flex gap-2.5 p-1.5 rounded-md border transition-all text-left",
                "bg-muted/10 border-border/30",
                "hover:border-primary/30 hover:bg-muted/30",
                "cursor-pointer"
            )}
            title={`分镜 #${(panel.order ?? 0) + 1}`}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onClick();
                }
            }}
        >
            {/* Thumbnail */}
            <div className="relative w-12 h-12 shrink-0 rounded overflow-hidden bg-muted border border-border/20">
                {hasImage ? (
                    <Image
                        src={panel.imageUrl!}
                        alt={`分镜 ${(panel.order ?? 0) + 1}`}
                        fill
                        className="object-cover"
                        sizes="48px"
                        loading="lazy"
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center">
                        <Film className="h-3 w-3 text-muted-foreground/30" />
                    </div>
                )}

                {/* Index Badge */}
                <div className="absolute top-0.5 left-0.5 w-3.5 h-3.5 rounded bg-black/60 backdrop-blur-[1px] flex items-center justify-center">
                    <span className="text-[8px] font-medium text-white/90">
                        {(panel.order ?? 0) + 1}
                    </span>
                </div>

                {/* Status Dot */}
                <div className="absolute bottom-0.5 right-0.5 flex gap-0.5">
                    {hasImage && <div className="w-1 h-1 rounded-full bg-green-500 shadow-sm" />}
                    {hasVideo && <div className="w-1 h-1 rounded-full bg-purple-500 shadow-sm" />}
                </div>
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0 flex flex-col justify-center gap-0.5">
                <div className="text-[11px] text-foreground/90 dark:text-foreground font-medium leading-tight line-clamp-1">
                    {panel.action || <span className="text-muted-foreground dark:text-muted-foreground/90 italic">无动作描述</span>}
                </div>
                {panel.dialogue ? (
                    <div className="text-[10px] text-muted-foreground/80 dark:text-muted-foreground/90 leading-tight line-clamp-1">
                        {panel.dialogue}
                    </div>
                ) : (
                    <div className="text-[10px] text-muted-foreground/50 dark:text-muted-foreground/70 italic">
                        无对白
                    </div>
                )}

                {/* Refs (Compact) */}
                {(matchedCharacters.length > 0 || panelItems.length > 0) && (
                    <div className="flex flex-wrap gap-1 mt-0.5">
                        {matchedCharacters.length > 0 && matchedCharacters.map(char => {
                            const hasRefImage = char.referenceImages && char.referenceImages.length > 0;
                            const isConfirmed = hasRefImage && char.referenceImages?.some(img => img.isConfirmed);
                            return (
                                <div
                                    key={char.id}
                                    className={cn(
                                        "flex items-center gap-0.5 px-1 py-0.5 rounded text-[9px] border transition-colors cursor-pointer",
                                        isConfirmed
                                            ? "bg-green-500/10 text-green-600 border-green-200 dark:border-green-800"
                                            : (hasRefImage
                                                ? "bg-amber-500/10 text-amber-600 border-amber-200 dark:border-amber-800"
                                                : "bg-muted text-muted-foreground border-border")
                                    )}
                                    title={char.name}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        if (onInspectCharacter) {
                                            onInspectCharacter(char.id);
                                        }
                                    }}
                                >
                                    <User className="h-2.5 w-2.5" />
                                    <span className="max-w-[40px] truncate">{char.name}</span>
                                </div>
                            );
                        })}
                        {panelItems.length > 0 && panelItems.map(item => {
                            const hasRefImage = !!item.imageUrl;
                            const isConfirmed = hasRefImage && item.isConfirmed;
                            return (
                                <div
                                    key={item.id}
                                    className={cn(
                                        "flex items-center gap-0.5 px-1 py-0.5 rounded text-[9px] border transition-colors cursor-pointer",
                                        isConfirmed
                                            ? "bg-green-500/10 text-green-600 border-green-200 dark:border-green-800"
                                            : (hasRefImage
                                                ? "bg-amber-500/10 text-amber-600 border-amber-200 dark:border-amber-800"
                                                : "bg-muted text-muted-foreground border-border")
                                    )}
                                    title={item.name}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        if (onInspectItem) {
                                            onInspectItem(item.id);
                                        }
                                    }}
                                >
                                    <Package className="h-2.5 w-2.5" />
                                    <span className="max-w-[40px] truncate">{item.name}</span>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}
