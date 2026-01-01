"use client";

import { Sidebar } from "./Sidebar";
import { EmptyState } from "./EmptyState";
import { SceneList } from "./SceneList";
import { ContinueButton } from "./ContinueButton";
import { Check, ChevronRight, Loader2, MapPin, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import type { useScenes } from "@/hooks/useScenes";
import type { useCharacters } from "@/hooks/useCharacters";

interface SceneSidebarProps {
    scenes: ReturnType<typeof useScenes>;
    characters: ReturnType<typeof useCharacters>;
    hasParsed: boolean;
    onContinue: () => void;
    onCollapse?: () => void;
    onImageClick?: (sceneId: string) => void;
}

export function SceneSidebar({ scenes, characters, hasParsed, onContinue, onCollapse, onImageClick }: SceneSidebarProps) {
    const confirmedCount = scenes.scenes.filter((s) => s.referenceImage?.isConfirmed).length;
    const allConfirmed = scenes.scenes.length > 0 && scenes.scenes.every((s) => s.referenceImage?.isConfirmed);
    const hasAnyImage = scenes.scenes.some((s) => s.referenceImage?.imageUrl);
    const allHaveImages = scenes.scenes.every((s) => s.referenceImage?.imageUrl);

    const isBatchGenerating = !allHaveImages && scenes.isBatchSceneGenerating;
    const actionLabel = !allHaveImages
        ? (isBatchGenerating ? "生成中..." : "全部生成")
        : "全部确认";

    return (
        <Sidebar
            width="w-[480px]"
            header={{
                icon: MapPin,
                title: "场景大纲",
                badge: scenes.badge,
                actions: (
                    <div className="flex items-center gap-1.5">
                        <span className="hidden sm:flex items-center gap-1 rounded-full border border-border/70 bg-background/70 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                            <span className={cn(
                                "h-1.5 w-1.5 rounded-full",
                                allConfirmed ? "bg-green-500" : "bg-primary/70"
                            )} />
                            {confirmedCount}/{scenes.scenes.length}
                        </span>
                        <button
                            type="button"
                            onClick={!allHaveImages ? scenes.handleBatchGenerateSceneRef : scenes.handleBatchConfirmSceneRef}
                            disabled={
                                (!allHaveImages && scenes.isBatchSceneGenerating)
                                || (allHaveImages && (!hasAnyImage || allConfirmed))
                            }
                            className={cn(
                                "h-7 px-2 rounded-full border border-border/60 text-[10px] shadow-sm transition-colors flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed",
                                !allHaveImages
                                    ? "bg-background/80 text-muted-foreground hover:text-foreground hover:bg-background"
                                    : hasAnyImage && !allConfirmed
                                        ? "bg-green-500/10 text-green-700 hover:bg-green-500/20"
                                        : "bg-background/80 text-muted-foreground hover:text-foreground hover:bg-background"
                            )}
                            aria-label={actionLabel}
                            title={actionLabel}
                        >
                            {!allHaveImages ? (
                                isBatchGenerating ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                    <Zap className="h-3.5 w-3.5" />
                                )
                            ) : (
                                <Check className="h-3.5 w-3.5" />
                            )}
                            <span className="hidden sm:inline">
                                {actionLabel}
                            </span>
                        </button>
                        {onCollapse && (
                            <button
                                type="button"
                                onClick={onCollapse}
                                className="h-7 w-7 rounded-full border border-border/60 bg-background/80 text-muted-foreground shadow-sm hover:text-foreground hover:bg-background transition-colors flex items-center justify-center"
                                aria-label="收起场景大纲"
                                title="收起场景大纲"
                            >
                                <ChevronRight className="h-4 w-4" />
                            </button>
                        )}
                    </div>
                ),
            }}
            footer={
                <ContinueButton
                    enabled={characters.allConfirmed}
                    onClick={onContinue}
                />
            }
            className="border-l border-r-0"
        >
            {!hasParsed ? (
                <EmptyState
                    icon={MapPin}
                    message="解析故事后自动生成场景"
                />
            ) : (
                <SceneList
                    scenes={scenes.scenes}
                    editingId={scenes.editingScene}
                    savingId={scenes.savingScene}
                    generatingRefId={scenes.generatingSceneRef}
                    onEdit={scenes.setEditingScene}
                    onCancel={scenes.handleCancelEdit}
                    onSave={scenes.handleSaveScene}
                    onChange={scenes.handleSceneChange}
                    hasChanges={scenes.hasSceneChanges}
                    onGenerateRef={scenes.handleGenerateSceneRef}
                    onConfirmRef={scenes.handleConfirmSceneRef}
                    onImageClick={onImageClick}
                />
            )}
        </Sidebar>
    );
}
