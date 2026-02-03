import { MapPin } from "lucide-react";
import { Button } from "@/components/ui";
import { ResourceCard } from "../../resources/ResourceCard";
import type { Scene, EpisodeLocation, Character, EpisodeItem } from "@/types/episode";
import { getSceneLocationSetting, getSceneLocationName } from "@/lib/scene/utils";

// Extracted Components & Hooks
import { SceneCardHeader } from "./components/SceneCardHeader";
import { useSceneUpload } from "./hooks/useSceneUpload";

// Existing Sub-components (Kept as is for now)
import { SceneLocationCard } from "../SceneLocationCard";
import { SceneScriptSection } from "../SceneScriptSection";
import { ScenePanelsPreview } from "../ScenePanelsPreview";

export interface SceneCardProps {
    scene: Scene;
    index: number;
    isExpanded: boolean;
    isEditing: boolean;
    isSaving: boolean;
    isGeneratingRef: boolean;
    hasUnsaved: boolean;
    onToggleExpand: () => void;
    onEdit: () => void;
    onCancel: () => void;
    onSave: () => void;
    onChange: (field: string | Partial<Scene>, value?: string | null) => void;
    onGenerateRef?: () => void;
    onDryRunRef?: () => void;
    onImageClick?: () => void;
    onInspectLocation?: (locationId: string) => void;
    onInspectCharacter?: (characterId: string) => void;
    onInspectItem?: (itemId: string) => void;
    locations?: EpisodeLocation[];
    episodeId?: string;
    characters?: Character[];
    items?: EpisodeItem[];
    seriesId?: string | null;
}

export function SceneCard({
    scene,
    index,
    isExpanded,
    isEditing,
    isSaving,
    isGeneratingRef,
    hasUnsaved,
    onToggleExpand,
    onEdit,
    onCancel,
    onSave,
    onChange,
    onGenerateRef,
    onDryRunRef,
    onImageClick,
    onInspectLocation,
    onInspectCharacter,
    onInspectItem,
    locations = [],
    episodeId,
    characters = [],
    items = [],
    seriesId,
}: SceneCardProps) {
    const hasRef = !!scene.referenceImage?.imageUrl;
    const panelCount = scene.panels?.length || 0;
    const generatedPanels = scene.panels?.filter(p => p.imageUrl).length || 0;

    // Use extracted hook for upload logic
    const { handleUpload } = useSceneUpload({
        episodeId,
        locations,
        scene,
        onChange
    });

    // Transform scene to match ResourceCard's expected format
    const resourceData = {
        ...scene,
        name: scene.name || `场景 ${index + 1}`,
        imageUrl: scene.referenceImage?.imageUrl || undefined,
        thumbnailUrl: scene.referenceImage?.thumbnailUrl || undefined,
        isConfirmed: false,
        setting: getSceneLocationSetting(scene) || getSceneLocationName(scene),
    };

    return (
        <ResourceCard
            resource={resourceData}
            icon={MapPin}
            resourceType="scene"
            showHistoryButton={true}
            isGenerating={isGeneratingRef}
            isExpanded={isExpanded}
            onGenerate={onGenerateRef}
            onDryRun={onDryRunRef}
            onImageClick={onImageClick}
            onToggleExpand={onToggleExpand}
            onEdit={onEdit}
            onUpload={handleUpload}
            editButtonLabel="编辑场景"
            uploadTooltip="上传场景氛围图"
            generateTooltip={hasRef ? "重新生成氛围图" : "生成场景氛围图"}
            renderHeader={(res: any) => (
                <SceneCardHeader
                    resource={res}
                    panelCount={panelCount}
                    generatedPanels={generatedPanels}
                    locations={locations}
                    isExpanded={isExpanded}
                    onInspectLocation={onInspectLocation}
                />
            )}
            renderDetails={(res: any) => {
                const resource = res as any;
                return (
                    <div className="pt-2 flex flex-col gap-5">
                        {/* SECTION 1: SCRIPT (Name & Description) */}
                        <SceneScriptSection
                            isEditing={isEditing}
                            name={resource.name}
                            description={resource.description}
                            onNameChange={(val: string) => onChange("name", val)}
                            onDescriptionChange={(val: string) => onChange("description", val)}
                        />

                        {/* SECTION 2: PANELS PREVIEW */}
                        {!isEditing && panelCount > 0 && (
                            <ScenePanelsPreview
                                panels={scene.panels || []}
                                episodeId={episodeId}
                                sceneId={scene.id}
                                maxVisible={9}
                                characters={characters}
                                items={items}
                                seriesId={seriesId}
                                onInspectCharacter={onInspectCharacter}
                                onInspectItem={onInspectItem}
                            />
                        )}

                        {/* SECTION 3: STAGE (Location & Atmosphere) - Only show in edit mode */}
                        {isEditing && (
                            <SceneLocationCard
                                isEditing={isEditing}
                                locationId={resource.episodeLocationId}
                                setting={resource.setting}
                                mood={resource.mood}
                                locations={locations}
                                onLocationChange={(val: string | null) => onChange("episodeLocationId", val)}
                                onSettingChange={(val: string) => onChange("setting", val)}
                                onMoodChange={(val: string) => onChange("mood", val)}
                                onInspectLocation={onInspectLocation}
                            />
                        )}

                        {/* Actions Row (Edit Mode Only) */}
                        {isEditing && (
                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/40">
                                <Button size="sm" variant="ghost" onClick={onCancel} disabled={isSaving} className="h-8 text-xs">取消</Button>
                                <Button size="sm" onClick={onSave} disabled={isSaving || !hasUnsaved} className="h-8 text-xs bg-primary text-primary-foreground shadow-sm hover:shadow transition-all">
                                    {isSaving ? "保存中..." : "保存修改"}
                                </Button>
                            </div>
                        )}
                    </div>
                );
            }}
            renderBadges={() => null}
        />
    );
}
