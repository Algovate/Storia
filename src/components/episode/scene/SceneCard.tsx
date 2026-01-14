import { useState } from "react";
import { MapPin, Film, Package, ShieldCheck, Edit2, Save } from "lucide-react";
import { ResourceCard } from "../resources/ResourceCard";
import type { Scene, EpisodeLocation } from "@/types/episode";
import { Button, Badge, Textarea, Input } from "@/components/ui";
import { CompactSelect } from "@/components/ui/CompactSelect";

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
    onConfirmRef?: () => void;
    onImageClick?: () => void;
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
    onConfirmRef,
    onImageClick,
    locations = [],
    episodeId,
}: SceneCardProps) {
    const hasRef = !!scene.referenceImage?.imageUrl;
    const refConfirmed = scene.referenceImage?.isConfirmed;
    const panelCount = scene.panels?.length || 0;
    const generatedPanels = scene.panels?.filter(p => p.imageUrl).length || 0;

    // Transform scene to match ResourceCard's expected format
    const resourceData = {
        ...scene,
        name: scene.name || `场景 ${index + 1}`,
        imageUrl: scene.referenceImage?.imageUrl,
        thumbnailUrl: scene.referenceImage?.thumbnailUrl,
        isConfirmed: refConfirmed,
    };

    return (
        <ResourceCard
            resource={resourceData}
            icon={MapPin}
            isGenerating={isGeneratingRef}
            isExpanded={isExpanded}
            onGenerate={onGenerateRef}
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

                    if (onChange && data.referenceImage) {
                        onChange({
                            referenceImage: data.referenceImage,
                        });
                    }
                } catch (error) {
                    console.error("Upload failed:", error);
                }
            }}
            editButtonLabel="编辑场景"
            renderHeader={(resource) => (
                <>
                    <div className="flex items-center gap-2">
                        <h4 className="font-bold text-sm truncate text-foreground/90">
                            {resource.name}
                        </h4>
                        {panelCount > 0 && (
                            <Badge variant="secondary" className="h-4 px-1.5 text-[9px] bg-cyan-500/10 text-cyan-600 border-cyan-500/30">
                                <Film className="h-2.5 w-2.5 mr-0.5" />
                                {generatedPanels}/{panelCount}
                            </Badge>
                        )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1 text-[10px] text-muted-foreground">
                        {resource.setting && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-background/70 px-1.5 py-0.5">
                                <MapPin className="h-3 w-3" />
                                {resource.setting}
                            </span>
                        )}
                        {resource.mood && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-background/70 px-1.5 py-0.5">
                                {resource.mood}
                            </span>
                        )}
                        {resource.sceneReason && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-background/70 px-1.5 py-0.5">
                                <ShieldCheck className="h-3 w-3" />
                                已记录理由
                            </span>
                        )}
                        {resource.items && resource.items.length > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-background/70 px-1.5 py-0.5">
                                <Package className="h-3 w-3" />
                                {resource.items.length} 物品
                            </span>
                        )}
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5 leading-snug">
                        {resource.description}
                    </p>
                </>
            )}
            renderDetails={(resource) => (
                <>
                    {isEditing ? (
                        <div className="space-y-3">
                            {/* Name */}
                            <div>
                                <label className="text-xs font-medium text-muted-foreground mb-1 block">场景名称</label>
                                <Input
                                    value={resource.name || ""}
                                    onChange={(e) => onChange("name", e.target.value)}
                                    placeholder="例如：咖啡厅对话"
                                    className="text-sm"
                                />
                            </div>

                            {/* Description */}
                            <div>
                                <label className="text-xs font-medium text-muted-foreground mb-1 block">场景描述</label>
                                <Textarea
                                    value={resource.description || ""}
                                    onChange={(e) => onChange("description", e.target.value)}
                                    placeholder="场景的详细描述..."
                                    rows={3}
                                    className="text-sm"
                                />
                            </div>

                            {/* Location Select */}
                            {locations.length > 0 && (
                                <div>
                                    <CompactSelect
                                        label="地点"
                                        value={resource.episodeLocationId || ""}
                                        onChange={(value) => onChange("episodeLocationId", value || null)}
                                        options={[
                                            { value: "", label: "未指定" },
                                            ...locations.map(loc => ({
                                                value: loc.id,
                                                label: loc.name
                                            }))
                                        ]}
                                    />
                                </div>
                            )}

                            {/* Setting & Mood */}
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-medium text-muted-foreground mb-1 block">场景</label>
                                    <Input
                                        value={resource.setting || ""}
                                        onChange={(e) => onChange("setting", e.target.value)}
                                        placeholder="例如：室内/室外"
                                        className="text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-medium text-muted-foreground mb-1 block">氛围</label>
                                    <Input
                                        value={resource.mood || ""}
                                        onChange={(e) => onChange("mood", e.target.value)}
                                        placeholder="例如：紧张、轻松"
                                        className="text-sm"
                                    />
                                </div>
                            </div>

                            {/* Action Buttons */}
                            <div className="flex gap-2 pt-2">
                                <Button
                                    size="sm"
                                    onClick={onSave}
                                    disabled={isSaving || !hasUnsaved}
                                    className="flex-1"
                                >
                                    <Save className="h-3.5 w-3.5 mr-2" />
                                    {isSaving ? "保存中..." : "保存修改"}
                                </Button>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={onCancel}
                                    disabled={isSaving}
                                    className="flex-1"
                                >
                                    取消
                                </Button>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {/* Display Details */}
                            {resource.description && (
                                <div>
                                    <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1">描述</div>
                                    <p className="text-sm text-foreground/90 leading-relaxed">{resource.description}</p>
                                </div>
                            )}

                            {/* Scene Metadata */}
                            <div className="grid grid-cols-2 gap-3 text-xs">
                                {resource.setting && (
                                    <div>
                                        <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1">场景</div>
                                        <p className="text-foreground/90">{resource.setting}</p>
                                    </div>
                                )}
                                {resource.mood && (
                                    <div>
                                        <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1">氛围</div>
                                        <p className="text-foreground/90">{resource.mood}</p>
                                    </div>
                                )}
                                {panelCount > 0 && (
                                    <div>
                                        <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1">分镜</div>
                                        <p className="text-foreground/90">{generatedPanels}/{panelCount} 已生成</p>
                                    </div>
                                )}
                            </div>

                            {/* Scene Reason */}
                            {resource.sceneReason && (
                                <div>
                                    <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1">场景理由</div>
                                    <p className="text-sm text-foreground/90 leading-relaxed bg-muted/30 p-2 rounded">{resource.sceneReason}</p>
                                </div>
                            )}
                        </div>
                    )}
                </>
            )}
            renderBadges={(resource) => (
                <>
                    {resource.setting && (
                        <Badge variant="secondary" className="text-xs bg-blue-500/10 text-blue-600 border-blue-500/30">
                            场景: {resource.setting}
                        </Badge>
                    )}
                    {resource.mood && (
                        <Badge variant="secondary" className="text-xs bg-indigo-500/10 text-indigo-600 border-indigo-500/30">
                            氛围: {resource.mood}
                        </Badge>
                    )}
                    {panelCount > 0 && (
                        <Badge variant="secondary" className="text-xs bg-cyan-500/10 text-cyan-600 border-cyan-500/30">
                            <Film className="h-3 w-3 mr-1" />
                            {generatedPanels}/{panelCount} 分镜
                        </Badge>
                    )}
                </>
            )}
        />
    );
}
