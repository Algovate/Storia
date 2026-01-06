"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import { Button, Input, Badge } from "@/components/ui";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import {
    Search,
    Zap,
    Trees,
    Footprints,
    MousePointer,
    Layers,
    Heart,
    Check,
    X,
} from "lucide-react";
import {
    SFX_CATEGORIES,
    SFXCategory,
    EnhancedSoundEffect,
    getCategoryKeys,
} from "@/lib/audio/sfxCategories";
import {
    getAllSFX,
    getSfxByCategory,
    searchSFX,
} from "@/lib/audio/sfxLibrary";
import { SFXPreviewPlayer } from "./SFXPreviewPlayer";

// Category icons mapping
const CATEGORY_ICONS: Record<SFXCategory, React.ElementType> = {
    impact: Zap,
    environment: Trees,
    foley: Footprints,
    ui: MousePointer,
    transition: Layers,
    emotion: Heart,
};

interface SFXBrowserProps {
    /** Currently selected SFX ID */
    selectedId?: string;
    /** Callback when an SFX is selected */
    onSelect?: (sfx: EnhancedSoundEffect) => void;
    /** Whether to show confirmation buttons */
    showConfirmButtons?: boolean;
    /** Callback when selection is confirmed */
    onConfirm?: (sfx: EnhancedSoundEffect) => void;
    /** Callback when selection is cancelled */
    onCancel?: () => void;
    /** Custom class name */
    className?: string;
    /** Max height for the browser */
    maxHeight?: string;
}

/**
 * Sound Effect Library Browser
 * Provides category navigation, search, and preview functionality
 */
export function SFXBrowser({
    selectedId,
    onSelect,
    showConfirmButtons = false,
    onConfirm,
    onCancel,
    className,
    maxHeight = "400px",
}: SFXBrowserProps) {
    const [activeCategory, setActiveCategory] = useState<SFXCategory | 'all'>('all');
    const [searchQuery, setSearchQuery] = useState("");
    const [pendingSelection, setPendingSelection] = useState<EnhancedSoundEffect | null>(null);
    const [playingSfxId, setPlayingSfxId] = useState<string | null>(null);

    const [availableSFX, setAvailableSFX] = useState<EnhancedSoundEffect[]>([]);

    // Fetch available SFX on mount
    useEffect(() => {
        const fetchStatus = async () => {
            try {
                const res = await fetch("/api/library/sfx/status");
                if (res.ok) {
                    const data: (EnhancedSoundEffect & { status: string })[] = await res.json();
                    setAvailableSFX(data.filter(s => s.status === 'present'));
                }
            } catch (error) {
                console.error("Failed to fetch SFX status:", error);
                // Fallback to static list if API fails, but this might show missing ones
                setAvailableSFX(getAllSFX());
            }
        };
        fetchStatus();
    }, []);

    // Get filtered sound effects
    const filteredSFX = useMemo(() => {
        let results = availableSFX;

        // Apply search
        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase();
            results = results.filter(sfx =>
                sfx.name.toLowerCase().includes(query) ||
                sfx.nameEn?.toLowerCase().includes(query) ||
                sfx.tags?.some(tag => tag.toLowerCase().includes(query))
            );
        }

        // Apply category filter
        if (activeCategory !== 'all') {
            results = results.filter(sfx => sfx.category === activeCategory);
        }

        return results;
    }, [availableSFX, activeCategory, searchQuery]);

    // Group by subcategory for display
    const groupedSFX = useMemo(() => {
        const groups: Record<string, EnhancedSoundEffect[]> = {};

        filteredSFX.forEach(sfx => {
            const key = sfx.subcategory || sfx.category;
            if (!groups[key]) {
                groups[key] = [];
            }
            groups[key].push(sfx);
        });

        return groups;
    }, [filteredSFX]);

    const handleSelect = useCallback((sfx: EnhancedSoundEffect) => {
        if (showConfirmButtons) {
            setPendingSelection(sfx);
        } else {
            onSelect?.(sfx);
        }
    }, [showConfirmButtons, onSelect]);

    const handleConfirm = useCallback(() => {
        if (pendingSelection) {
            onConfirm?.(pendingSelection);
            setPendingSelection(null);
        }
    }, [pendingSelection, onConfirm]);

    const handleCancel = useCallback(() => {
        setPendingSelection(null);
        onCancel?.();
    }, [onCancel]);

    const handlePlayStateChange = useCallback((sfxId: string, isPlaying: boolean) => {
        setPlayingSfxId(isPlaying ? sfxId : null);
    }, []);

    const currentSelection = pendingSelection?.id || selectedId;

    return (
        <div className={cn("flex flex-col rounded-lg border bg-card", className)}>
            {/* Header with search */}
            <div className="border-b p-3">
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        placeholder="搜索音效..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-9"
                    />
                </div>
            </div>

            {/* Category tabs */}
            <div className="flex gap-1 overflow-x-auto border-b p-2">
                <Button
                    variant={activeCategory === 'all' ? 'default' : 'ghost'}
                    size="sm"
                    onClick={() => setActiveCategory('all')}
                    className="shrink-0"
                >
                    全部
                </Button>
                {getCategoryKeys().map((cat) => {
                    const Icon = CATEGORY_ICONS[cat];
                    const info = SFX_CATEGORIES[cat];
                    return (
                        <Button
                            key={cat}
                            variant={activeCategory === cat ? 'default' : 'ghost'}
                            size="sm"
                            onClick={() => setActiveCategory(cat)}
                            className="shrink-0 gap-1.5"
                        >
                            <Icon className="h-3.5 w-3.5" />
                            <span>{info.label}</span>
                        </Button>
                    );
                })}
            </div>

            {/* SFX List */}
            <ScrollArea style={{ height: maxHeight }}>
                <div className="p-2">
                    {Object.entries(groupedSFX).map(([group, sfxList]) => (
                        <div key={group} className="mb-4 last:mb-0">
                            <h4 className="mb-2 px-2 text-xs font-medium uppercase text-muted-foreground">
                                {group}
                            </h4>
                            <div className="space-y-1">
                                {sfxList.map((sfx) => (
                                    <div
                                        key={sfx.id}
                                        className={cn(
                                            "group flex items-center gap-2 rounded-lg p-2 transition-colors",
                                            "hover:bg-accent/50 cursor-pointer",
                                            currentSelection === sfx.id && "bg-accent ring-1 ring-primary"
                                        )}
                                        onClick={() => handleSelect(sfx)}
                                    >
                                        {/* Preview button */}
                                        <SFXPreviewPlayer
                                            sfx={sfx}
                                            compact
                                            onPlayStateChange={(playing) =>
                                                handlePlayStateChange(sfx.id, playing)
                                            }
                                        />

                                        {/* SFX info */}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="font-medium truncate">
                                                    {sfx.name}
                                                </span>
                                                {sfx.loop && (
                                                    <Badge variant="outline" className="text-[10px] px-1 py-0">
                                                        循环
                                                    </Badge>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                                {sfx.nameEn && (
                                                    <span className="truncate">{sfx.nameEn}</span>
                                                )}
                                                {sfx.duration && (
                                                    <span className="tabular-nums">
                                                        {sfx.duration.toFixed(1)}s
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {/* Intensity indicator */}
                                        {sfx.intensity && (
                                            <div className="flex gap-0.5">
                                                {['soft', 'medium', 'hard'].map((level, i) => (
                                                    <div
                                                        key={level}
                                                        className={cn(
                                                            "w-1 h-3 rounded-full",
                                                            i <= ['soft', 'medium', 'hard'].indexOf(sfx.intensity!)
                                                                ? "bg-primary"
                                                                : "bg-muted"
                                                        )}
                                                    />
                                                ))}
                                            </div>
                                        )}

                                        {/* Selected indicator */}
                                        {currentSelection === sfx.id && (
                                            <Check className="h-4 w-4 text-primary shrink-0" />
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}

                    {filteredSFX.length === 0 && (
                        <div className="py-8 text-center text-muted-foreground">
                            {searchQuery ? "未找到匹配的音效" : "此分类暂无音效"}
                        </div>
                    )}
                </div>
            </ScrollArea>

            {/* Footer with confirm/cancel */}
            {showConfirmButtons && pendingSelection && (
                <div className="flex items-center justify-between border-t p-3">
                    <div className="text-sm">
                        已选择: <span className="font-medium">{pendingSelection.name}</span>
                    </div>
                    <div className="flex gap-2">
                        <Button variant="ghost" size="sm" onClick={handleCancel}>
                            <X className="mr-1 h-4 w-4" />
                            取消
                        </Button>
                        <Button size="sm" onClick={handleConfirm}>
                            <Check className="mr-1 h-4 w-4" />
                            确认
                        </Button>
                    </div>
                </div>
            )}

            {/* Attribution footer for licensed content */}
            {pendingSelection?.source && (
                <div className="border-t px-3 py-2 text-[10px] text-muted-foreground">
                    来源: {pendingSelection.source}
                    {pendingSelection.author && ` • ${pendingSelection.author}`}
                    {pendingSelection.license && ` • ${pendingSelection.license}`}
                </div>
            )}
        </div>
    );
}

export default SFXBrowser;
