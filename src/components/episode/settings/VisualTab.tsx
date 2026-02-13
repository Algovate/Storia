"use client";

import { CompactSelect, SwitchRow, ChipSelector, Separator, LockedBadge, Button } from "@/components/ui";
import { Laugh, Wand2, ShieldCheck, ShieldOff, Lock, RefreshCw, InfoIcon } from "lucide-react";
import { StyleReferenceUploader, type StyleReferenceImage } from "@/components/shared/StyleReferenceUploader";
import { REPRESENTATION_TYPES, STYLE_PRESET_CATALOG, type RepresentationType } from "@/lib/style/profiles";
import { IMAGE_GEN_MODELS, IMAGE_EDIT_MODELS } from "@/lib/config/constants";
import { useActiveModels } from "@/hooks/useActiveModels";
import { SORA_STYLES } from "@/lib/video/soraStyles";
import { getVideoModelCapabilities } from "@/lib/modelCapabilities";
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
    const modelCaps = getVideoModelCapabilities(formState.videoModel);
    const isSoraFamily = modelCaps.modelFamily === "sora2" || modelCaps.modelFamily === "sora2-pro";
    const isPromptStrategyOmniRef = formState.promptStrategy === "OMNI_REF";
    const soraStyleEnabled = isSoraFamily && !isPromptStrategyOmniRef;
    const soraStyleDisabledReason = !isSoraFamily
        ? "当前视频模型非 Sora 家族，此项不生效"
        : "当前使用 OmniRef Prompt 策略，此项不生效";

    return (
        <div className="space-y-4">
            {/* Header / Sync Area */}
            <div className="flex items-center justify-between mb-2">
                <div>
                    <h3 className="text-lg font-semibold">视觉风格</h3>
                    <p className="text-xs text-muted-foreground">定义画面的艺术风格与生成模型</p>
                </div>
                {linkedSeries && (
                    <Button
                        onClick={handleSyncStyle}
                        disabled={isSyncing}
                        variant="ghost"
                        size="sm"
                        className="h-8 text-xs gap-1.5"
                    >
                        {isSyncing ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                        从系列同步
                    </Button>
                )}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
                {/* Left Column: Core Style Definitions */}
                <div className="space-y-4">
                    <div className="p-4 rounded-xl border bg-card/50 space-y-4 h-full">
                        <div className="flex items-center gap-2 mb-2">
                            <Wand2 className="h-4 w-4 text-primary" />
                            <h4 className="font-medium text-sm">核心风格</h4>
                        </div>

                        <div className="space-y-3">
                            <ChipSelector
                                label="表现形式"
                                options={REPRESENTATION_TYPES.map(t => ({ value: t.value, label: t.label }))}
                                value={formState.representationType}
                                onChange={(v) => { updateField("representationType", v as RepresentationType); updateField("stylePreset", null); }}
                            />

                            <div>
                                <div className="flex items-center justify-between mb-1.5">
                                    <span className="text-xs font-medium">风格预设</span>
                                    {isStyleFieldLocked("stylePreset") && <LockedBadge />}
                                </div>
                                <CompactSelect
                                    label=""
                                    value={formState.stylePreset || ""}
                                    options={STYLE_PRESET_CATALOG[formState.representationType as RepresentationType]?.map(p => ({ value: p.id, label: p.label })) || []}
                                    onChange={(v) => !isStyleFieldLocked("stylePreset") && updateField("stylePreset", v)}
                                    disabled={isStyleFieldLocked("stylePreset")}
                                />
                                {formState.stylePreset === 'use_reference' && !isStyleFieldLocked("stylePreset") && (
                                    <div className="mt-3">
                                        <StyleReferenceUploader
                                            images={tryParseImages(formState.styleReferenceImages) || []}
                                            onUpload={async (file) => {
                                                setIsUploadingRef(true);
                                                try {
                                                    const formData = new FormData();
                                                    formData.append("file", file);
                                                    const res = await fetch(`/api/episodes/${episodeId}/style-reference/image`, { method: "POST", body: formData });
                                                    if (!res.ok) throw new Error("上传失败");
                                                    const data = await res.json();
                                                    updateField("styleReferenceImages", JSON.stringify(data.images));
                                                } catch { toast.error("上传失败"); }
                                                finally { setIsUploadingRef(false); }
                                            }}
                                            onDelete={async (index) => {
                                                try {
                                                    const res = await fetch(`/api/episodes/${episodeId}/style-reference/image`, {
                                                        method: "DELETE", body: JSON.stringify({ index }), headers: { "Content-Type": "application/json" }
                                                    });
                                                    if (!res.ok) throw new Error("删除失败");
                                                    const data = await res.json();
                                                    updateField("styleReferenceImages", JSON.stringify(data.images));
                                                } catch { toast.error("删除失败"); }
                                            }}
                                            isUploading={isUploadingRef}
                                            description="上传剧集参考图"
                                        />
                                    </div>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-medium">风格微调</label>
                                    {isStyleFieldLocked("styleDetail") && <LockedBadge />}
                                </div>
                                <textarea
                                    rows={2}
                                    placeholder="输入额外的风格描述词..."
                                    value={formState.styleDetail}
                                    onChange={(e) => !isStyleFieldLocked("styleDetail") && updateField("styleDetail", e.target.value)}
                                    disabled={isStyleFieldLocked("styleDetail")}
                                    className="w-full p-2.5 rounded-md border bg-background text-xs focus:ring-1 focus:ring-primary/20 resize-none"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right Column: Models & Advanced */}
                <div className="space-y-4">
                    <div className="p-4 rounded-xl border bg-card/50 space-y-4">
                        <div className="flex items-center gap-2 mb-2">
                            <Laugh className="h-4 w-4 text-primary" />
                            <h4 className="font-medium text-sm">模型配置</h4>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-medium">生成模型</label>
                                    {seriesLocks.imageGenModel && <LockedBadge />}
                                </div>
                                <CompactSelect
                                    label=""
                                    value={formState.imageGenModel}
                                    options={imageGenOptions}
                                    onChange={(v) => updateField("imageGenModel", v)}
                                    disabled={!!seriesLocks.imageGenModel}
                                />
                            </div>
                            <div className="space-y-1">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-medium">编辑模型</label>
                                    {seriesLocks.imageEditModel && <LockedBadge />}
                                </div>
                                <CompactSelect
                                    label=""
                                    value={formState.imageEditModel || "doubao-seededit-3-0-i2i"}
                                    options={imageEditOptions}
                                    onChange={(v) => updateField("imageEditModel", v)}
                                    disabled={!!seriesLocks.imageEditModel}
                                />
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-medium">Sora 模板风格（仅 Sora）</label>
                            <CompactSelect
                                label=""
                                value={formState.soraGenerationStyle || ""}
                                options={Object.entries(SORA_STYLES).map(([k, v]) => ({ value: k, label: v }))}
                                onChange={(v) => updateField("soraGenerationStyle", v || null)}
                                disabled={!soraStyleEnabled}
                            />
                            {!soraStyleEnabled && (
                                <p className="text-[10px] text-muted-foreground">{soraStyleDisabledReason}</p>
                            )}
                        </div>

                        <div className="space-y-1">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-medium text-muted-foreground">全局负向提示词</label>
                                {isStyleFieldLocked("globalNegativePrompt") && <LockedBadge />}
                            </div>
                            <textarea
                                rows={2}
                                placeholder="输入不希望出现的元素..."
                                value={formState.globalNegativePrompt}
                                onChange={(e) => !isStyleFieldLocked("globalNegativePrompt") && updateField("globalNegativePrompt", e.target.value)}
                                disabled={isStyleFieldLocked("globalNegativePrompt")}
                                className="w-full p-2.5 rounded-md border bg-background text-xs focus:ring-1 focus:ring-primary/20 resize-none"
                            />
                        </div>

                        <div className="pt-2">
                            <SwitchRow
                                icon={formState.skipConsistencyCheck ? ShieldOff : ShieldCheck}
                                label="角色一致性检测"
                                description="检测生成图中的角色特征是否符合设定"
                                checked={!formState.skipConsistencyCheck}
                                onCheckedChange={(checked) => updateField("skipConsistencyCheck", !checked)}
                            />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
