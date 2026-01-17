"use client";

import { useState } from "react";
import { MapPin } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { SceneCard, type SceneCardProps } from "./scene/SceneCard";
import type { Scene, EpisodeLocation } from "@/types/episode";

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
    onConfirmRef?: (sceneId: string) => void;
    onImageClick?: (sceneId: string) => void;
    locations?: EpisodeLocation[];
    episodeId?: string;
}

// ============================================================================
// Sub-components
// ============================================================================

function EmptyState() {
    return (
        <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="h-12 w-12 rounded-full bg-muted/50 flex items-center justify-center mb-3">
                <MapPin className="h-6 w-6 text-muted-foreground/50" />
            </div>
            <p className="text-xs text-muted-foreground">
                解析故事后自动生成场景
            </p>
        </div>
    );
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
    onConfirmRef,
    onImageClick,
    locations = [], // Default to empty
    episodeId,
}: SceneListProps) {
    const [expandedId, setExpandedId] = useState<string | null>(null);

    if (scenes.length === 0) {
        return <EmptyState />;
    }

    const confirmedRefs = scenes.filter(s => s.referenceImage?.isConfirmed).length;
    const hasAllRefs = confirmedRefs === scenes.length && scenes.length > 0;

    return (
        <div className="space-y-3">
            {/* Progress bar */}
            {scenes.length > 0 && (
                <div className="h-1 bg-muted rounded-full overflow-hidden">
                    <div
                        className={cn(
                            "h-full transition-all duration-500 rounded-full",
                            hasAllRefs ? "bg-green-500" : "bg-primary"
                        )}
                        style={{ width: `${(confirmedRefs / scenes.length) * 100}%` }}
                    />
                </div>
            )}

            {/* Scene Cards */}
            <div className="space-y-2">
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
                        onConfirmRef={onConfirmRef ? () => onConfirmRef(scene.id) : undefined}
                        onImageClick={onImageClick ? () => onImageClick(scene.id) : undefined}
                        locations={locations}
                        episodeId={episodeId}
                    />
                ))}
            </div>
        </div>
    );
}

// Re-export types for consumers
export type { Scene, SceneCardProps };
