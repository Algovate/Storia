"use client";

import { useState } from "react";
import { MapPin, Wand2 } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { SceneCard, type SceneCardProps } from "./scene/SceneCard";
import type { Scene, EpisodeLocation, Character, EpisodeItem } from "@/types/episode";

// ============================================================================
// Types
// ============================================================================

interface SceneListProps {
    scenes: Scene[];
    editingId: string | null;
    savingId: string | null;
    generatingRefId?: string | null;
    onEdit: (sceneId: string) => void;
    onCancel: () => void;
    onSave: (sceneId: string) => void;
    onChange: (sceneId: string, field: string | Partial<Scene>, value?: string | null) => void;
    hasChanges: (sceneId: string) => boolean;
    onGenerateRef?: (sceneId: string) => void;
    onDryRunRef?: (sceneId: string) => void;
    onConfirmRef?: (sceneId: string) => void;
    onImageClick?: (sceneId: string) => void;
    onInspectLocation?: (locationId: string) => void;
    onInspectCharacter?: (characterId: string) => void;
    onInspectItem?: (itemId: string) => void;
    locations?: EpisodeLocation[];
    episodeId?: string;
    characters?: Character[];
    items?: EpisodeItem[];
    seriesId?: string | null;
}

// ============================================================================
// Main Component
// ============================================================================

export function SceneList({
    scenes,
    editingId,
    savingId,
    generatingRefId,
    onEdit,
    onCancel,
    onSave,
    onChange,
    hasChanges,
    onGenerateRef,
    onDryRunRef,
    onConfirmRef,
    onImageClick,
    onInspectLocation,
    onInspectCharacter,
    onInspectItem,
    locations = [],
    episodeId,
    characters = [],
    items = [],
    seriesId,
}: SceneListProps) {
    const [expandedId, setExpandedId] = useState<string | null>(null);

    if (scenes.length === 0) {
        return null; // Parent handles empty state now
    }

    const confirmedRefs = scenes.filter(s => s.referenceImage?.imageUrl).length;
    const hasAllRefs = confirmedRefs === scenes.length && scenes.length > 0;

    return (
        <div className="space-y-4">
            {/* Progress Header */}
            <div className="space-y-2">
                {/* Progress bar */}
                <div className="flex items-center gap-2 text-xs text-muted-foreground dark:text-muted-foreground/90">
                    <span>场景氛围进度</span>
                    <span className={cn(
                        "font-medium",
                        hasAllRefs ? "text-green-600 dark:text-green-400" : "text-foreground dark:text-foreground"
                    )}>
                        {confirmedRefs}/{scenes.length}
                    </span>
                </div>
                <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                    <div
                        className={cn(
                            "h-full transition-all duration-500 rounded-full",
                            hasAllRefs ? "bg-green-500" : "bg-primary"
                        )}
                        style={{ width: `${(confirmedRefs / scenes.length) * 100}%` }}
                    />
                </div>
            </div>

            {/* Scene Cards */}
            <div className="space-y-3">
                {scenes.map((scene, idx) => (
                    <SceneCard
                        key={scene.id}
                        scene={scene}
                        index={idx}
                        isExpanded={expandedId === scene.id}
                        isEditing={editingId === scene.id}
                        isSaving={savingId === scene.id}
                        isGeneratingRef={generatingRefId === scene.id}
                        hasUnsaved={hasChanges(scene.id)}
                        onToggleExpand={() => setExpandedId(expandedId === scene.id ? null : scene.id)}
                        onEdit={() => onEdit(scene.id)}
                        onCancel={onCancel}
                        onSave={() => onSave(scene.id)}
                        onChange={(field, value) => onChange(scene.id, field, value)}
                        onGenerateRef={onGenerateRef ? () => onGenerateRef(scene.id) : undefined}
                        onDryRunRef={onDryRunRef ? () => onDryRunRef(scene.id) : undefined}
                        onConfirmRef={onConfirmRef ? () => onConfirmRef(scene.id) : undefined}
                        onImageClick={onImageClick ? () => onImageClick(scene.id) : undefined}
                        locations={locations}
                        episodeId={episodeId}
                        onInspectLocation={onInspectLocation}
                        onInspectCharacter={onInspectCharacter}
                        onInspectItem={onInspectItem}
                        characters={characters}
                        items={items}
                        seriesId={seriesId}
                    />
                ))}
            </div>
        </div>
    );
}

// Re-export types for consumers
export type { Scene, SceneCardProps };
