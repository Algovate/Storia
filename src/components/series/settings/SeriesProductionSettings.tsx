"use client";

import { useMemo } from "react";
import { Lock, Sparkles, Clapperboard, Film, Monitor, Gauge, Square, Settings2 } from "lucide-react";
import { CompactSelect, SwitchRow, useToast } from "@/components/ui";
import { useActiveModels } from "@/hooks/useActiveModels";
import { useVideoModelCapabilities } from "@/hooks/useVideoModelCapabilities";
import { ProductionStrategySelector } from "@/components/common/ProductionStrategySelector";
import { SanitizationConfigPanel } from "@/components/common/SanitizationConfigPanel";
import { ASPECT_RATIOS } from "@/lib/config/constants";
import {
    VIDEO_MODELS,
    TTS_MODELS,
    IMAGE_GEN_MODELS,
    IMAGE_RESOLUTIONS,
    IMAGE_EDIT_MODELS
} from "@/lib/config/constants";
import { DURATION_OPTIONS } from "@/lib/episode/formConfig";
import { EPISODE_DEFAULTS } from "@/lib/schemas/episodeSchemas";
import type { SeriesFormState } from "@/types/series";
import type { Series } from "@/types/episode";

interface SeriesProductionSettingsProps {
    formState: SeriesFormState;
    updateField: <K extends keyof SeriesFormState>(key: K, value: SeriesFormState[K]) => void;
    seriesId: string;
    series: Series | null;
    onRefreshSeries?: () => Promise<void>;
}

export function SeriesProductionSettings({ formState, updateField, seriesId, series, onRefreshSeries }: SeriesProductionSettingsProps) {
    const toast = useToast();

    // Dynamic Model Loading
    const { models: activeImageGenModels } = useActiveModels("image");
    const { models: activeImageEditModels } = useActiveModels("image_edit");
    const { models: activeVideoModels } = useActiveModels("video");
    const { models: activeTTSModels } = useActiveModels("tts");

    const imageGenOptions = useMemo(() => activeImageGenModels.length > 0
        ? activeImageGenModels.map(m => ({ value: m.id, label: m.name, badge: m.badge, description: m.description }))
        : IMAGE_GEN_MODELS, [activeImageGenModels]);

    const imageEditOptions = useMemo(() => activeImageEditModels.length > 0
        ? activeImageEditModels.map(m => ({ value: m.id, label: m.name, badge: m.badge, description: m.description }))
        : IMAGE_EDIT_MODELS, [activeImageEditModels]);

    const videoOptions = useMemo(() => activeVideoModels.length > 0
        ? activeVideoModels.map(m => ({ value: m.id, label: m.name, badge: m.badge, description: m.description }))
        : VIDEO_MODELS, [activeVideoModels]);

    const ttsOptions = useMemo(() => activeTTSModels.length > 0
        ? activeTTSModels.map(m => ({ value: m.id, label: m.name, badge: m.badge, description: m.description }))
        : TTS_MODELS, [activeTTSModels]);

    const isVideoDisabled = formState.sandiaoMode;

    // Get model capabilities for aspect ratio filtering
    const modelCapabilities = useVideoModelCapabilities(formState.videoModel);
    const supportedAspectRatios = modelCapabilities?.supportedAspectRatios;

    // Filter aspect ratios based on model capabilities
    const availableAspectRatios = useMemo(() => {
        if (!supportedAspectRatios || supportedAspectRatios.length === 0) {
            // If no restrictions, show all
            return ASPECT_RATIOS;
        }
        // Filter to only show supported ratios
        return ASPECT_RATIOS.filter(ratio => supportedAspectRatios.includes(ratio.value));
    }, [supportedAspectRatios]);

    // Build aspect ratio options from available ratios
    const aspectRatioOptions = useMemo(() => {
        return availableAspectRatios.map(ratio => ({
            value: ratio.value,
            label: `${ratio.value} (${ratio.label.split('(')[1]?.replace(')', '') || ratio.label})`
        }));
    }, [availableAspectRatios]);

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-2 mb-2">
                <Settings2 className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold text-foreground">生产规范</h3>
            </div>

            {/* Production Strategy Section - Full Width */}
            <div className="p-5 rounded-lg border bg-card/50 shadow-sm">
                <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-[1fr_300px]">
                    <div className="space-y-3">
                        <ProductionStrategySelector
                            currentAspectRatio={formState.aspectRatio}
                            value={formState.productionStrategy}
                            onChange={(v) => updateField("productionStrategy", v)}
                            onApply={(specs) => {
                                updateField("imageResolution", specs.imageResolution);
                                if (specs.videoModel) updateField("videoModel", specs.videoModel);
                            }}
                        />
                    </div>
                    <div className="space-y-3">
                        <div className="p-3 rounded-md bg-muted/30 border border-muted-foreground/10">
                            <SwitchRow
                                icon={Lock}
                                label="锁定优化策略"
                                description="所有剧集遵循同一套优化方案，防止参数漂移"
                                checked={formState.lockProductionStrategy}
                                onCheckedChange={(v) => updateField("lockProductionStrategy", v)}
                                className="mb-0"
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* 3-Column Grid for Specs */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {/* Visual Card */}
                <div className="p-4 rounded-lg border bg-card shadow-sm space-y-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        <Clapperboard className="h-3.5 w-3.5" />
                        视觉生产规范
                    </div>
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <CompactSelect
                                label="图像生成模型"
                                value={formState.imageGenModel}
                                options={imageGenOptions}
                                onChange={(v) => updateField("imageGenModel", v)}
                            />
                            <SwitchRow
                                icon={Lock}
                                label="锁定图像模型"
                                description=""
                                checked={formState.lockImageGenModel}
                                onCheckedChange={(v) => updateField("lockImageGenModel", v)}
                                size="sm"
                            />
                        </div>
                        <div className="space-y-2">
                            <CompactSelect
                                label="图像编辑模型"
                                value={formState.imageEditModel || "doubao-seededit-3-0-i2i"}
                                options={imageEditOptions}
                                onChange={(v) => updateField("imageEditModel", v)}
                            />
                            <SwitchRow
                                icon={Lock}
                                label="锁定编辑模型"
                                description=""
                                checked={formState.lockImageEditModel}
                                onCheckedChange={(v) => updateField("lockImageEditModel", v)}
                                size="sm"
                            />
                        </div>
                        <div className="space-y-2">
                            <CompactSelect
                                label="图像分辨率"
                                value={formState.imageResolution}
                                options={IMAGE_RESOLUTIONS}
                                onChange={(v) => updateField("imageResolution", v)}
                            />
                            <SwitchRow
                                icon={Lock}
                                label="锁定分辨率"
                                description=""
                                checked={formState.lockImageResolution}
                                onCheckedChange={(v) => updateField("lockImageResolution", v)}
                                size="sm"
                            />
                        </div>
                    </div>
                </div>

                {/* Video Card */}
                <div className="p-4 rounded-lg border bg-card shadow-sm space-y-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        <Film className="h-3.5 w-3.5" />
                        视频生产规范
                    </div>
                    <div className={`space-y-4 ${isVideoDisabled ? "opacity-70" : ""}`}>
                        <div className="space-y-2">
                            <CompactSelect
                                label="视频生成模型"
                                value={formState.videoModel}
                                options={videoOptions}
                                onChange={(v) => updateField("videoModel", v)}
                                disabled={isVideoDisabled}
                            />
                            {isVideoDisabled ? (
                                <div className="text-[10px] text-amber-600 bg-amber-50 px-2 py-1 rounded">
                                    沙雕漫模式禁用视频生成
                                </div>
                            ) : (
                                <SwitchRow
                                    icon={Lock}
                                    label="锁定视频模型"
                                    description=""
                                    checked={formState.lockVideoModel}
                                    onCheckedChange={(v) => updateField("lockVideoModel", v)}
                                    size="sm"
                                />
                            )}
                        </div>

                        <div className="pt-2 space-y-2">
                            <SwitchRow
                                icon={Square}
                                label="单片段模式"
                                description="强制单分镜输出单片段"
                                checked={formState.singleClipMode}
                                onCheckedChange={(v) => updateField("singleClipMode", v)}
                                disabled={isVideoDisabled}
                                size="sm"
                            />
                            <SwitchRow
                                icon={Lock}
                                label="锁定"
                                description=""
                                checked={formState.lockSingleClipMode}
                                onCheckedChange={(v) => updateField("lockSingleClipMode", v)}
                                disabled={isVideoDisabled}
                                size="sm"
                            />
                        </div>

                        <div className="pt-2 space-y-2">
                            <SwitchRow
                                icon={Square}
                                label="拼图插入黑帧"
                                description="左上角插入黑帧辅助生成"
                                checked={formState.gridIncludeBlackFrame}
                                onCheckedChange={(v) => updateField("gridIncludeBlackFrame", v)}
                                disabled={isVideoDisabled}
                                size="sm"
                            />
                            <SwitchRow
                                icon={Lock}
                                label="锁定"
                                description=""
                                checked={formState.lockGridIncludeBlackFrame}
                                onCheckedChange={(v) => updateField("lockGridIncludeBlackFrame", v)}
                                disabled={isVideoDisabled}
                                size="sm"
                            />
                        </div>
                    </div>
                </div>

                {/* Output & Audio Card (Combined) */}
                <div className="space-y-4">
                    {/* Output Specs */}
                    <div className="p-4 rounded-lg border bg-card shadow-sm space-y-4">
                        <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                            <Monitor className="h-3.5 w-3.5" />
                            输出规格
                        </div>
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <CompactSelect
                                    label="默认画面比例"
                                    value={formState.aspectRatio || "16:9"}
                                    options={aspectRatioOptions.length > 0 ? aspectRatioOptions : [
                                        { value: "1:1", label: "1:1 (正方形)" },
                                        { value: "16:9", label: "16:9 (横屏)" },
                                        { value: "9:16", label: "9:16 (竖屏)" },
                                        { value: "4:3", label: "4:3 (标准)" },
                                        { value: "3:4", label: "3:4 (纵向)" },
                                    ]}
                                    onChange={(v) => updateField("aspectRatio", v)}
                                />
                                <SwitchRow
                                    icon={Lock}
                                    label="锁定画面比例"
                                    description=""
                                    checked={formState.lockAspectRatio}
                                    onCheckedChange={(v) => updateField("lockAspectRatio", v)}
                                    size="sm"
                                />
                            </div>
                            <div className="space-y-2">
                                <CompactSelect
                                    label="默认目标时长"
                                    value={String(formState.targetDuration ?? EPISODE_DEFAULTS.targetDuration)}
                                    options={DURATION_OPTIONS.map(opt => ({
                                        value: opt.value,
                                        label: `${opt.label} (${opt.sublabel})`,
                                        badge: opt.badge,
                                    }))}
                                    onChange={(v) => updateField("targetDuration", parseInt(v, 10))}
                                />
                                <SwitchRow
                                    icon={Lock}
                                    label="锁定目标时长"
                                    description=""
                                    checked={formState.lockTargetDuration}
                                    onCheckedChange={(v) => updateField("lockTargetDuration", v)}
                                    size="sm"
                                />
                            </div>
                            <div className="pt-2">
                                <SwitchRow
                                    icon={Gauge}
                                    label="高保真模式"
                                    description="严格角色一致性控制"
                                    checked={formState.highFidelityMode}
                                    onCheckedChange={(v) => updateField("highFidelityMode", v)}
                                    size="sm"
                                />
                                <SwitchRow
                                    icon={Lock}
                                    label="锁定"
                                    description=""
                                    checked={formState.lockHighFidelityMode}
                                    onCheckedChange={(v) => updateField("lockHighFidelityMode", v)}
                                    size="sm"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Audio & Compliance */}
                    <div className="p-4 rounded-lg border bg-card shadow-sm space-y-4">
                        <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                            <Sparkles className="h-3.5 w-3.5" />
                            音频与合规
                        </div>
                        <div className="space-y-4">
                            <CompactSelect
                                label="默认 TTS 模型"
                                value={formState.ttsModel}
                                options={ttsOptions}
                                onChange={(v) => updateField("ttsModel", v)}
                            />
                            <div className="pt-2 border-t border-border/50">
                                <SanitizationConfigPanel
                                    value={series?.sanitizationConfig ?? null}
                                    onChange={async (config) => {
                                        try {
                                            if (onRefreshSeries) {
                                                const res = await fetch(`/api/series/${seriesId}`, {
                                                    method: "PATCH",
                                                    headers: { "Content-Type": "application/json" },
                                                    body: JSON.stringify({ sanitizationConfig: config }),
                                                });
                                                if (!res.ok) throw new Error("Failed to update sanitization config");
                                                toast.success("内容净化配置已保存");
                                                await onRefreshSeries();
                                            }
                                        } catch (error) {
                                            console.error("Failed to update sanitization config:", error);
                                            toast.error("保存配置失败");
                                        }
                                    }}
                                    globalConfig={{ enabled: false, min_length: 50, whitelist: { enabled: true } }}
                                    level="series"
                                />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
