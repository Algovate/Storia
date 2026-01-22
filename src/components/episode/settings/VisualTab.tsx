"use client";

import { CompactSelect, SwitchRow, ChipSelector, Separator, LockedBadge, Button } from "@/components/ui";
import { Laugh, Wand2, ShieldCheck, ShieldOff, Lock, RefreshCw, InfoIcon } from "lucide-react";
import { StyleReferenceUploader, type StyleReferenceImage } from "@/components/shared/StyleReferenceUploader";
import { REPRESENTATION_TYPES, STYLE_PRESET_CATALOG, type RepresentationType } from "@/lib/style/profiles";
import { IMAGE_GEN_MODELS, IMAGE_EDIT_MODELS } from "@/lib/config/constants";
import { useActiveModels } from "@/hooks/useActiveModels";
import { SORA_STYLES } from "@/lib/video/soraStyles";
import type { StyleLocks } from "@/types/style";
import { useToast } from "@/components/ui";
import { useState } from "react";

import { SettingsFormState } from "@/hooks/useEpisodeSettings";

interface VisualTabProps {
    formState: SettingsFormState;
    seriesLocks: any;
    styleLocks?: StyleLocks | null;
    linkedSeries?: { id: string;[key: string]: unknown } | null;
    episodeId?: string;
    updateField: <K extends keyof SettingsFormState>(field: K, value: SettingsFormState[K]) => void;
    onFieldChange?: (field: string, value: unknown) => void; // Optional callback for locked fields
}

export function VisualTab({ formState, seriesLocks, styleLocks, linkedSeries, episodeId, updateField }: VisualTabProps) {
    const { models: activeImageGenModels } = useActiveModels("image");
    const { models: activeImageEditModels } = useActiveModels("image_edit");
    const toast = useToast();
    const [isSyncing, setIsSyncing] = useState(false);
    const [isUploadingRef, setIsUploadingRef] = useState(false);

    // Helper to parse images
    const tryParseImages = (jsonStr: string | null): StyleReferenceImage[] | null => {
        if (!jsonStr) return null;
        try {
            return JSON.parse(jsonStr);
        } catch {
            return null;
        }
    };

    // Helper to check if a style field is locked
    const isStyleFieldLocked = (field: string): boolean => {
        return styleLocks?.lockedFields?.includes(field) ?? false;
    };

    // Helper to get series value for a locked field (for display)
    const getSeriesValue = (field: string): string | null => {
        if (!linkedSeries) return null;
        const value = (linkedSeries as Record<string, unknown>)[field];
        if (typeof value === "string") return value;
        if (value === null || value === undefined) return null;
        return String(value);
    };

    const handleSyncStyle = async () => {
        if (!episodeId) return;
        setIsSyncing(true);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/sync-style`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ forceSync: false }),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "同步失败");
            }

            const result = await res.json();
            toast.success(result.message || "风格已同步");
            // Refresh page to show updated values
            window.location.reload();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "同步失败");
        } finally {
            setIsSyncing(false);
        }
    };

    const imageGenOptions = activeImageGenModels.length > 0
        ? activeImageGenModels.map(m => ({ value: m.id, label: m.name, badge: m.badge, description: m.description }))
        : IMAGE_GEN_MODELS;

    const imageEditOptions = activeImageEditModels.length > 0
        ? activeImageEditModels.map(m => ({ value: m.id, label: m.name, badge: m.badge, description: m.description }))
        : IMAGE_EDIT_MODELS;

    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-lg font-semibold">视觉风格</h3>
                <p className="text-sm text-muted-foreground">定义画面的艺术风格与生成模型</p>
            </div>

            <div className="p-6 rounded-xl border bg-card text-card-foreground shadow-sm space-y-6">
                {/* Sync Button */}
                {linkedSeries && (
                    <div className="flex items-center justify-between p-3 rounded-lg border border-primary/20 bg-primary/5">
                        <div>
                            <p className="text-sm font-medium">系列风格同步</p>
                            <p className="text-xs text-muted-foreground">
                                从系列同步风格设置到当前剧集
                            </p>
                        </div>
                        <Button
                            onClick={handleSyncStyle}
                            disabled={isSyncing}
                            variant="outline"
                            size="sm"
                            className="flex items-center gap-2"
                        >
                            {isSyncing ? (
                                <>
                                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                                    同步中...
                                </>
                            ) : (
                                <>
                                    <RefreshCw className="h-3.5 w-3.5" />
                                    同步风格
                                </>
                            )}
                        </Button>
                    </div>
                )}

                <ChipSelector
                    label="表现形式 (Representation)"
                    options={REPRESENTATION_TYPES.map(t => ({ value: t.value, label: t.label }))}
                    value={formState.representationType}
                    onChange={(v) => { updateField("representationType", v as RepresentationType); updateField("stylePreset", null); }}
                    note="决定画面基础质感"
                />

                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">风格预设 (Style Preset)</span>
                        {isStyleFieldLocked("stylePreset") && <LockedBadge />}
                    </div>
                    <ChipSelector
                        label=""
                        options={STYLE_PRESET_CATALOG[formState.representationType as RepresentationType]?.map(p => ({ value: p.id, label: p.label })) || []}
                        value={formState.stylePreset}
                        onChange={(v) => {
                            if (!isStyleFieldLocked("stylePreset")) {
                                updateField("stylePreset", v);
                            }
                        }}
                        allowNull
                        note={isStyleFieldLocked("stylePreset")
                            ? `已锁定：使用系列值 "${getSeriesValue("stylePreset") || "未设置"}"`
                            : "在该表现形式下的具体艺术流派"}
                    />
                    {isStyleFieldLocked("stylePreset") && (
                        <p className="text-[11px] text-muted-foreground">
                            此字段已被系列锁定，无法修改
                        </p>
                    )}

                    {/* Style Reference Image Uploader */}
                    {formState.stylePreset === 'use_reference' && !isStyleFieldLocked("stylePreset") && (
                        <div className="mt-4 border-t pt-4">
                            <div className="mb-4">
                                <h4 className="text-sm font-medium mb-1">剧集风格参考图</h4>
                                <p className="text-xs text-muted-foreground mb-3">
                                    上传剧集专属的参考图。如未上传，将自动使用系列的参考图。
                                </p>

                                {linkedSeries && (linkedSeries as any).styleReferenceImages && (
                                    <div className="mb-3 p-3 bg-muted/50 rounded-lg text-xs flex items-start gap-2">
                                        <InfoIcon className="h-3.5 w-3.5 mt-0.5 text-blue-500" />
                                        <div>
                                            <span className="font-medium">系列继承状态：</span>
                                            系列已有 {JSON.parse((linkedSeries as any).styleReferenceImages).length} 张参考图。
                                            {(tryParseImages(formState.styleReferenceImages)?.length || 0) > 0
                                                ? "当前上传的剧集参考图将优先于系列图使用。"
                                                : "当前将直接使用系列参考图。"}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <StyleReferenceUploader
                                images={tryParseImages(formState.styleReferenceImages) || []}
                                onUpload={async (file) => {
                                    setIsUploadingRef(true);
                                    try {
                                        const formData = new FormData();
                                        formData.append("file", file);
                                        const res = await fetch(`/api/episodes/${episodeId}/style-reference/image`, {
                                            method: "POST",
                                            body: formData
                                        });
                                        if (!res.ok) throw new Error("Upload failed");
                                        const data = await res.json();
                                        updateField("styleReferenceImages", JSON.stringify(data.images));
                                    } catch (e) {
                                        toast.error("上传失败");
                                    } finally {
                                        setIsUploadingRef(false);
                                    }
                                }}
                                onDelete={async (index) => {
                                    try {
                                        const res = await fetch(`/api/episodes/${episodeId}/style-reference/image`, {
                                            method: "DELETE",
                                            body: JSON.stringify({ index }),
                                            headers: { "Content-Type": "application/json" }
                                        });
                                        if (!res.ok) throw new Error("Delete failed");
                                        const data = await res.json();
                                        updateField("styleReferenceImages", JSON.stringify(data.images));
                                    } catch (e) {
                                        toast.error("删除失败");
                                    }
                                }}
                                isUploading={isUploadingRef}
                                description="上传剧集参考图 (优先级 > 系列参考图)"
                            />
                        </div>
                    )}
                </div>

                <div className="space-y-2">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Wand2 className="h-3.5 w-3.5 text-primary" />
                            <label className="text-sm font-medium">风格微调 (Prompt Detail)</label>
                        </div>
                        {isStyleFieldLocked("styleDetail") && <LockedBadge />}
                    </div>
                    <input
                        type="text"
                        placeholder="输入额外的风格描述词，如: noir lighting, cinematic composition, gritty texture..."
                        value={formState.styleDetail}
                        onChange={(e) => {
                            if (!isStyleFieldLocked("styleDetail")) {
                                updateField("styleDetail", e.target.value);
                            }
                        }}
                        disabled={isStyleFieldLocked("styleDetail")}
                        className="w-full h-10 px-3 rounded-lg border border-input bg-background/50 focus:bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    />
                    {isStyleFieldLocked("styleDetail") && getSeriesValue("styleDetail") && (
                        <p className="text-[11px] text-muted-foreground">
                            已锁定：系列值 &quot;{getSeriesValue("styleDetail")}&quot;
                        </p>
                    )}
                    {!isStyleFieldLocked("styleDetail") && (
                        <p className="text-[11px] text-muted-foreground">这些提示词将叠加在预设风格之上。</p>
                    )}
                </div>

                <Separator />

                <div className="space-y-3">
                    <ChipSelector
                        label="Sora 导演风格 (Sora Director Style)"
                        options={Object.entries(SORA_STYLES).map(([k, v]) => ({ value: k, label: v }))}
                        value={formState.soraGenerationStyle || null}
                        onChange={(v) => updateField("soraGenerationStyle", v || null)}
                        allowNull
                        note="强制指定 Sora 生成视频时的导演风格，覆盖 AI 自动选择"
                    />
                </div>

                <Separator />

                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <label className="text-sm font-medium">图像生成模型</label>
                        {seriesLocks.imageGenModel && <LockedBadge />}
                    </div>
                    <CompactSelect
                        label=""
                        value={formState.imageGenModel}
                        options={imageGenOptions}
                        onChange={(v) => updateField("imageGenModel", v)}
                        disabled={!!seriesLocks.imageGenModel}
                    />
                    <p className="text-[11px] text-muted-foreground">用于从零生成角色、场景等图像 (Text-to-Image)</p>
                </div>

                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <label className="text-sm font-medium">图像编辑模型</label>
                        {seriesLocks.imageEditModel && <LockedBadge />}
                    </div>
                    <CompactSelect
                        label=""
                        value={formState.imageEditModel || "doubao-seededit-3-0-i2i"}
                        options={imageEditOptions}
                        onChange={(v) => updateField("imageEditModel", v)}
                        disabled={!!seriesLocks.imageEditModel}
                    />
                    <p className="text-[11px] text-muted-foreground">用于&quot;快速调整&quot;功能，在现有图像基础上定向编辑 (Image-to-Image)</p>
                </div>

                <div className="space-y-3 pt-2">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <label className="text-sm font-medium text-muted-foreground">全局负向提示词 (Negative Prompt)</label>
                            {isStyleFieldLocked("globalNegativePrompt") && <LockedBadge />}
                        </div>
                        {!isStyleFieldLocked("globalNegativePrompt") && (
                            <button
                                onClick={() => updateField("globalNegativePrompt", "text, speech bubbles, watermark, blurry, low quality, distorted, ugly, extra limbs, bad anatomy")}
                                className="text-xs text-primary hover:underline font-medium"
                            >填入通用推荐</button>
                        )}
                    </div>
                    <textarea
                        placeholder="输入不需要出现在画面中的元素..."
                        value={formState.globalNegativePrompt}
                        onChange={(e) => {
                            if (!isStyleFieldLocked("globalNegativePrompt")) {
                                updateField("globalNegativePrompt", e.target.value);
                            }
                        }}
                        disabled={isStyleFieldLocked("globalNegativePrompt")}
                        className="w-full min-h-[80px] p-3 rounded-lg border border-input bg-background/50 focus:bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-y disabled:opacity-50 disabled:cursor-not-allowed"
                    />
                    {isStyleFieldLocked("globalNegativePrompt") && getSeriesValue("globalNegativePrompt") && (
                        <p className="text-[11px] text-muted-foreground">
                            已锁定：使用系列值
                        </p>
                    )}
                </div>

                <SwitchRow
                    icon={formState.skipConsistencyCheck ? ShieldOff : ShieldCheck}
                    label="角色一致性检测"
                    description="开启后，系统会自动检测生成图中的角色特征是否符合设定"
                    checked={!formState.skipConsistencyCheck}
                    onCheckedChange={(checked) => updateField("skipConsistencyCheck", !checked)}
                />

                <SwitchRow
                    icon={Laugh}
                    label="沙雕漫模式（长条 9–12 格）"
                    description="仅创建时可设置"
                    checked={formState.sandiaoMode}
                    onCheckedChange={() => { }}
                    disabled
                />
            </div>
        </div>
    );
}
