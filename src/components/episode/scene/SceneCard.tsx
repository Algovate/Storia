import { Film, MapPin } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { ResourceCard } from "../resources/ResourceCard";
import type { Scene, EpisodeLocation, Character, EpisodeItem } from "@/types/episode";
import { Badge, Button } from "@/components/ui";
import { SceneLocationCard } from "./SceneLocationCard";
import { SceneScriptSection } from "./SceneScriptSection";
import { ScenePanelsPreview } from "./ScenePanelsPreview";
import { getSceneLocationSetting, getSceneLocationName } from "@/lib/scene/utils";
import Image from "next/image";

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
    // onConfirmRef removed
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
    // onConfirmRef removed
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
    // refConfirmed removed
    const hasRef = !!scene.referenceImage?.imageUrl;
    const panelCount = scene.panels?.length || 0;
    const generatedPanels = scene.panels?.filter(p => p.imageUrl).length || 0;

    // Transform scene to match ResourceCard's expected format
    const resourceData = {
        ...scene,
        name: scene.name || `场景 ${index + 1}`,
        imageUrl: scene.referenceImage?.imageUrl || undefined,
        thumbnailUrl: scene.referenceImage?.thumbnailUrl || undefined,
        isConfirmed: false, // Always false or true? ResourceCard might use it for checkmark. We want to remove checkmark. Let's send false or remove it if possible. ResourceCard logic: isConfirmed shows checkmark. So false is correct.
        setting: getSceneLocationSetting(scene) || getSceneLocationName(scene), // Backwards compatibility for UI components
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
            // onConfirm removed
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
            uploadTooltip="上传场景氛围图"
            generateTooltip={hasRef ? "重新生成氛围图" : "生成场景氛围图"}
            renderHeader={(res) => {
                const resource = res as any;
                return (
                    <div className="flex flex-col gap-1.5 min-w-0">
                        {/* Title Row */}
                        <div className="flex items-center gap-2.5">
                            <span className="font-mono text-[10px] text-muted-foreground dark:text-muted-foreground/90 w-5">
                                #{resource.order + 1}
                            </span>
                            <h4 className="font-semibold text-sm text-foreground truncate">
                                {resource.name}
                            </h4>
                            {panelCount > 0 && (
                                <Badge variant="secondary" className="h-4 px-1.5 rounded-sm text-[9px] font-normal bg-primary/5 dark:bg-primary/15 text-primary dark:text-primary/90 border-primary/20 dark:border-primary/40">
                                    <Film className="h-2.5 w-2.5 mr-1 opacity-70 dark:opacity-90" />
                                    {generatedPanels}/{panelCount}
                                </Badge>
                            )}
                        </div>

                        {/* Meta Row - Only show if has content and distinct from title */}
                        <div className="flex flex-wrap items-center gap-2 text-[10px]">
                            {resource.mood && (
                                <div className="flex items-center text-muted-foreground dark:text-muted-foreground/90">
                                    <span className="opacity-70 dark:opacity-90 mr-1">氛围:</span>
                                    <span className="dark:text-foreground/80">{resource.mood}</span>
                                </div>
                            )}
                            {/* Location in header with thumbnail and status */}
                            {resource.episodeLocationId && locations.length > 0 && (() => {
                                const location = locations.find(l => l.id === resource.episodeLocationId);
                                if (location) {
                                    const hasImage = !!location.imageUrl;
                                    const isConfirmed = location.isConfirmed ?? false;
                                    const statusText = isConfirmed ? "已确认" : hasImage ? "有图片" : "无图片";

                                    return (
                                        <div
                                            className="flex items-center gap-1.5 text-muted-foreground dark:text-muted-foreground/90 cursor-pointer hover:text-foreground dark:hover:text-foreground transition-colors group/location"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                if (onInspectLocation) {
                                                    onInspectLocation(location.id);
                                                }
                                            }}
                                            title={`${location.name} - ${statusText}`}
                                        >
                                            {/* Location thumbnail */}
                                            <div className="relative h-4 w-4 rounded overflow-hidden border border-border/30 dark:border-border/50 group-hover/location:border-primary/40 dark:group-hover/location:border-primary/60 transition-colors shrink-0">
                                                {hasImage ? (
                                                    <Image
                                                        src={location.imageUrl!}
                                                        alt={location.name}
                                                        fill
                                                        className="object-cover"
                                                        sizes="16px"
                                                    />
                                                ) : (
                                                    <div className="absolute inset-0 flex items-center justify-center bg-muted/30 dark:bg-muted/50">
                                                        <MapPin className="h-2 w-2 text-muted-foreground/40 dark:text-muted-foreground/70" />
                                                    </div>
                                                )}
                                                {/* Status indicator */}
                                                <div className={cn(
                                                    "absolute -bottom-0.5 -right-0.5 w-1.5 h-1.5 rounded-full border border-background",
                                                    isConfirmed ? "bg-green-500 dark:bg-green-400" : hasImage ? "bg-amber-500 dark:bg-amber-400" : "bg-red-500 dark:bg-red-400"
                                                )} />
                                            </div>
                                            <span className="text-[10px] dark:text-foreground/80">{location.name}</span>
                                        </div>
                                    );
                                }
                                return null;
                            })()}
                        </div>

                        {/* Description Preview (Collapsed only) */}
                        {!isExpanded && resource.description && !resource.description.startsWith("From scene setting") && resource.description !== resource.name && (
                            <p className="text-xs text-muted-foreground/80 dark:text-foreground/70 line-clamp-1 mt-0.5 font-light">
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
                                onLocationChange={(val) => onChange("episodeLocationId", val)}
                                onSettingChange={(val) => onChange("setting", val)}
                                onMoodChange={(val) => onChange("mood", val)}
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
            renderBadges={() => null} // No badges in footer, moved to header or inline
        />
    );
}
