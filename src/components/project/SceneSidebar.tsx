"use client";

import { Sidebar } from "./Sidebar";
import { EmptyState } from "./EmptyState";
import { SceneList } from "./SceneList";
import { ContinueButton } from "./ContinueButton";
import { ChevronRight, MapPin } from "lucide-react";
import type { useScenes } from "@/hooks/useScenes";
import type { useCharacters } from "@/hooks/useCharacters";

interface SceneSidebarProps {
    scenes: ReturnType<typeof useScenes>;
    characters: ReturnType<typeof useCharacters>;
    hasParsed: boolean;
    onContinue: () => void;
    onCollapse?: () => void;
}

export function SceneSidebar({ scenes, characters, hasParsed, onContinue, onCollapse }: SceneSidebarProps) {
    return (
        <Sidebar
            width="w-[400px]"
            header={{
                icon: MapPin,
                title: "场景大纲",
                badge: scenes.badge,
                actions: onCollapse ? (
                    <button
                        type="button"
                        onClick={onCollapse}
                        className="h-7 w-7 rounded-md border border-border/60 bg-background/70 text-muted-foreground hover:text-foreground hover:bg-background transition-colors flex items-center justify-center"
                        aria-label="收起场景大纲"
                        title="收起场景大纲"
                    >
                        <ChevronRight className="h-4 w-4" />
                    </button>
                ) : null,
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
                    onBatchGenerateRef={scenes.handleBatchGenerateSceneRef}
                    onBatchConfirmRef={scenes.handleBatchConfirmSceneRef}
                    isBatchGenerating={scenes.isBatchSceneGenerating}
                />
            )}
        </Sidebar>
    );
}
