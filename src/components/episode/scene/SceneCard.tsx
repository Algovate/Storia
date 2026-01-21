import { Film, MapPin } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { ResourceCard } from "../resources/ResourceCard";
import type { Scene, EpisodeLocation } from "@/types/episode";
import { Badge, Button } from "@/components/ui";
import { SceneLocationCard } from "./SceneLocationCard";
import { SceneScriptSection } from "./SceneScriptSection";
import { ScenePanelsPreview } from "./ScenePanelsPreview";
import { getSceneLocationSetting, getSceneLocationName } from "@/lib/scene/utils";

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
    onConfirmRef?: () => void;
    onImageClick?: () => void;
    onInspectLocation?: (locationId: string) => void;
    locations?: EpisodeLocation[];
    episodeId?: string;
}

const CAMERA_OPTIONS = [
    { value: "closeup", label: "特写 (Close-up)" },
    { value: "medium", label: "中景 (Medium Shot)" },
    { value: "wide", label: "远景 (Wide Shot)" },
    { value: "pov", label: "第一人称 (POV)" },
    { value: "over-shoulder", label: "过肩 (Over-Shoulder)" },
];

const getCameraLabel = (cameraType?: string | null) => {
    const option = CAMERA_OPTIONS.find(opt => opt.value === cameraType);
    return option?.label || cameraType || "未设置";
};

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
    onConfirmRef,
    onImageClick,
    onInspectLocation,
    locations = [],
    episodeId,
}: SceneCardProps) {
    const hasRef = !!scene.referenceImage?.imageUrl;
    const refConfirmed = scene.referenceImage?.isConfirmed ?? false;
    const panelCount = scene.panels?.length || 0;
    const generatedPanels = scene.panels?.filter(p => p.imageUrl).length || 0;

    // Transform scene to match ResourceCard's expected format
    const resourceData = {
        ...scene,
        name: scene.name || `场景 ${index + 1}`,
        imageUrl: scene.referenceImage?.imageUrl || undefined,
        thumbnailUrl: scene.referenceImage?.thumbnailUrl || undefined,
        isConfirmed: refConfirmed,
        setting: getSceneLocationSetting(scene) || getSceneLocationName(scene), // Backwards compatibility for UI components
    };

    return (
        <ResourceCard
            resource={resourceData}
            icon={MapPin}
            isGenerating={isGeneratingRef}
            isExpanded={isExpanded}
            onGenerate={onGenerateRef}
            onDryRun={onDryRunRef}
            onConfirm={onConfirmRef}
            onImageClick={onImageClick}
            onToggleExpand={onToggleExpand}
            onEdit={onEdit}
            onUpload={async (file) => {
                const formData = new FormData();
                formData.append("file", file);

                try {
                    // Try to resolve episodeId from props or location data or scene structure if available
                    const targetEpisodeId = episodeId || locations?.[0]?.episodeId || (scene as any).story?.episodeId || (scene as any).episodeId;

                    if (!targetEpisodeId) {
                        console.error("Episode ID missing for Scene upload");
                        return;
                    }

                    const res = await fetch(`/api/episodes/${targetEpisodeId}/scenes/${scene.id}/image`, {
                        method: "POST",
                        body: formData,
                    });

                    if (!res.ok) throw new Error("Upload failed");

                    const data = await res.json();

                    if (onChange) {
                        onChange({});
                    }
                } catch (error) {
                    console.error("Upload failed:", error);
                }
            }}
            editButtonLabel="编辑场景"
            renderHeader={(res) => {
                const resource = res as any;
                return (
                    <div className="flex flex-col gap-1.5 min-w-0">
                        {/* Title Row */}
                        <div className="flex items-center gap-2.5">
                            <span className="font-mono text-[10px] text-muted-foreground/60 w-5">
                                #{resource.order + 1}
                            </span>
                            <h4 className="font-semibold text-sm text-foreground truncate">
                                {resource.name}
                            </h4>
                            {panelCount > 0 && (
                                <Badge variant="secondary" className="h-4 px-1.5 rounded-sm text-[9px] font-normal bg-primary/5 text-primary border-primary/20">
                                    <Film className="h-2.5 w-2.5 mr-1 opacity-70" />
                                    {generatedPanels}/{panelCount}
                                </Badge>
                            )}
                        </div>

                        {/* Meta Row - Only show if has content and distinct from title */}
                        {resource.mood && (
                            <div className="flex flex-wrap items-center gap-2 text-[10px]">
                                {resource.mood && (
                                    <div className="flex items-center text-muted-foreground">
                                        <span className="opacity-70 mr-1">氛围:</span>
                                        <span>{resource.mood}</span>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Description Preview (Collapsed only) */}
                        {!isExpanded && resource.description && !resource.description.startsWith("From scene setting") && resource.description !== resource.name && (
                            <p className="text-xs text-muted-foreground/80 line-clamp-1 mt-0.5 font-light">
                                {resource.description}
                            </p>
                        )}
                    </div>
                )
            }}
            renderDetails={(res) => {
                const resource = res as any;
                return (
                    <div className="pt-2 flex flex-col gap-5">
                        {/* SECTION 1: SCRIPT (Name & Description) */}
                        <SceneScriptSection
                            isEditing={isEditing}
                            name={resource.name}
                            description={resource.description}
                            onNameChange={(val) => onChange("name", val)}
                            onDescriptionChange={(val) => onChange("description", val)}
                        />

                        {/* SECTION 2: STAGE (Location & Atmosphere) */}
                        <SceneLocationCard
                            isEditing={isEditing}
                            locationId={resource.episodeLocationId}
                            setting={resource.setting}
                            mood={resource.mood}
                            locations={locations}
                            onLocationChange={(val) => onChange("episodeLocationId", val)}
                            onSettingChange={(val) => onChange("setting", val)}
                            onMoodChange={(val) => onChange("mood", val)}
                            onInspectLocation={onInspectLocation}
                        />

                        {/* SECTION 3: PANELS PREVIEW */}
                        {!isEditing && panelCount > 0 && (
                            <ScenePanelsPreview
                                panels={scene.panels || []}
                                episodeId={episodeId}
                                sceneId={scene.id}
                                maxVisible={9}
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
            renderBadges={() => null} // No badges in footer, moved to header or inline
        />
    );
}
