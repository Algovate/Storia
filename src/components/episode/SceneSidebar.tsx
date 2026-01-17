"use client";

import { Sidebar } from "./Sidebar";
import { EmptyState } from "./EmptyState";
import { SceneList } from "./SceneList";
import { Check, ChevronRight, Loader2, MapPin, Zap } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import type { useScenes } from "@/hooks/useScenes";
import type { useCharacters } from "@/hooks/useCharacters";

interface SceneSidebarProps {
    scenes: ReturnType<typeof useScenes>;
    hasParsed: boolean;
    onCollapse?: () => void;
    onImageClick?: (sceneId: string) => void;
    episodeId: string;
}

export function SceneSidebar({ scenes, hasParsed, onCollapse, onImageClick, episodeId }: SceneSidebarProps) {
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
                title: "剧本大纲",
                badge: scenes.badge,
                actions: (
                    <div className="flex items-center gap-1.5">
                        {onCollapse && (
                            <button
                                type="button"
                                onClick={onCollapse}
                                className="h-7 w-7 rounded-full border border-border/60 bg-background/80 text-muted-foreground shadow-sm hover:text-foreground hover:bg-background transition-colors flex items-center justify-center"
                                aria-label="收起大纲"
                                title="收起大纲"
                            >
                                <ChevronRight className="h-4 w-4" />
                            </button>
                        )}
                    </div>
                ),
            }}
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
                    episodeId={episodeId}
                />
            )}
        </Sidebar>
    );
}
