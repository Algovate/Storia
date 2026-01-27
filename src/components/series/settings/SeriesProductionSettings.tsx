"use client";

import { useMemo } from "react";
import { Lock, Sparkles, Clapperboard, Film, Monitor, Gauge, Square } from "lucide-react";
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
        <div className="space-y-6">
            <div>
                <h3 className="text-lg font-semibold">生产规范 (Production Standards)</h3>
                <p className="text-sm text-muted-foreground">定义系列的技术规格、模型选择与生产策略</p>
            </div>

            {/* Production Strategy Section */}
            <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
                <div className="rounded-xl border border-slate-200 bg-white px-4 py-4">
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
                <div className="rounded-xl border border-slate-200 bg-white px-4 py-4">
                    <SwitchRow
                        icon={Lock}
                        label="锁定优化策略"
                        description="所有剧集遵循同一套优化方案"
                        checked={formState.lockProductionStrategy}
                        onCheckedChange={(v) => updateField("lockProductionStrategy", v)}
                    />
                    <div className="mt-4 flex items-start gap-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                        <Sparkles className="mt-0.5 h-3.5 w-3.5 text-slate-400" />
                        生产规范锁定后，剧集内的参数会自动继承并不可修改，避免工序漂移。
                    </div>
                </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
                <div className="rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-sm">
                    <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <Clapperboard className="h-4 w-4" />
                        视觉生产规范
                    </div>
                    <div className="grid gap-4">
                        <div className="rounded-xl border border-slate-200/70 bg-white px-4 py-4">
                            <CompactSelect
                                label="图像生成模型"
                                value={formState.imageGenModel}
                                options={imageGenOptions}
                                onChange={(v) => updateField("imageGenModel", v)}
                            />
                            <SwitchRow
                                icon={Lock}
                                label="锁定图像模型"
                                description="所有剧集必须使用此模型"
                                checked={formState.lockImageGenModel}
                                onCheckedChange={(v) => updateField("lockImageGenModel", v)}
                            />
                        </div>
                        <div className="rounded-xl border border-slate-200/70 bg-white px-4 py-4">
                            <CompactSelect
                                label="图像编辑模型"
                                value={formState.imageEditModel || "doubao-seededit-3-0-i2i"}
                                options={imageEditOptions}
                                onChange={(v) => updateField("imageEditModel", v)}
                            />
                            <SwitchRow
                                icon={Lock}
                                label="锁定编辑模型"
                                description="所有剧集的调整功能使用此模型"
                                checked={formState.lockImageEditModel}
                                onCheckedChange={(v) => updateField("lockImageEditModel", v)}
                            />
                        </div>
                        <div className="rounded-xl border border-slate-200/70 bg-white px-4 py-4">
                            <CompactSelect
                                label="图像分辨率"
                                value={formState.imageResolution}
                                options={IMAGE_RESOLUTIONS}
                                onChange={(v) => updateField("imageResolution", v)}
                            />
                            <SwitchRow
                                icon={Lock}
                                label="锁定分辨率"
                                description="所有剧集限制为此分辨率"
                                checked={formState.lockImageResolution}
                                onCheckedChange={(v) => updateField("lockImageResolution", v)}
                            />
                        </div>
                    </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-sm">
                    <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <Film className="h-4 w-4" />
                        视频生产规范
                    </div>
                    <div className={`grid gap-4 ${isVideoDisabled ? "opacity-70" : ""}`}>
                        <div className="rounded-xl border border-slate-200/70 bg-white px-4 py-4">
                            <CompactSelect
                                label="视频生成模型"
                                value={formState.videoModel}
                                options={videoOptions}
                                onChange={(v) => updateField("videoModel", v)}
                                disabled={isVideoDisabled}
                            />
                            {isVideoDisabled && (
                                <div className="mt-2 rounded-lg border border-amber-200/70 bg-amber-50 px-3 py-2 text-xs text-amber-700">
                                    沙雕漫模式默认不生成视频，关闭该模式后可配置视频模型。
                                </div>
                            )}
                            <SwitchRow
                                icon={Lock}
                                label="锁定视频模型"
                                description={isVideoDisabled ? "沙雕漫模式下不可修改" : "所有剧集必须使用此模型"}
                                checked={formState.lockVideoModel}
                                onCheckedChange={(v) => {
                                    if (isVideoDisabled) return;
                                    updateField("lockVideoModel", v);
                                }}
                                disabled={isVideoDisabled}
                            />
                        </div>
                        <div className="rounded-xl border border-slate-200/70 bg-white px-4 py-4">
                            <SwitchRow
                                icon={Square}
                                label="单片段模式"
                                description="强制单分镜输出单片段视频，减少分段拼接"
                                checked={formState.singleClipMode}
                                onCheckedChange={(v) => updateField("singleClipMode", v)}
                                disabled={isVideoDisabled}
                            />
                            <SwitchRow
                                icon={Lock}
                                label="锁定单片段模式"
                                description="强制所有剧集遵循此设置"
                                checked={formState.lockSingleClipMode}
                                onCheckedChange={(v) => updateField("lockSingleClipMode", v)}
                                disabled={isVideoDisabled}
                            />
                        </div>
                        <div className="rounded-xl border border-slate-200/70 bg-white px-4 py-4">
                            <SwitchRow
                                icon={Square}
                                label="在拼图首位插入黑屏"
                                description="强制在生成的参考图拼图左上角插入纯黑帧，这有助于某些模型更好地理解画面结构"
                                checked={formState.gridIncludeBlackFrame}
                                onCheckedChange={(v) => updateField("gridIncludeBlackFrame", v)}
                                disabled={isVideoDisabled}
                            />
                            <SwitchRow
                                icon={Lock}
                                label="锁定拼图黑屏设置"
                                description="强制所有剧集遵循此设置"
                                checked={formState.lockGridIncludeBlackFrame}
                                onCheckedChange={(v) => updateField("lockGridIncludeBlackFrame", v)}
                                disabled={isVideoDisabled}
                            />
                        </div>
                    </div>
                </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
                <div className="rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-sm">
                    <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <Monitor className="h-4 w-4" />
                        输出规格
                    </div>
                    <div className="grid gap-4">
                        <div className="rounded-xl border border-slate-200/70 bg-white px-4 py-4">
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
                            {supportedAspectRatios && supportedAspectRatios.length > 0 && (
                                <p className="mt-2 text-[10px] text-slate-500">
                                    当前模型支持: {supportedAspectRatios.join(", ")}
                                </p>
                            )}
                            <SwitchRow
                                icon={Lock}
                                label="锁定画面比例"
                                description="所有剧集强制使用此画面比例"
                                checked={formState.lockAspectRatio}
                                onCheckedChange={(v) => updateField("lockAspectRatio", v)}
                            />
                        </div>
                        <div className="rounded-xl border border-slate-200/70 bg-white px-4 py-4">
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
                            <div className="mt-1.5 text-xs text-slate-500">
                                当前设置: {formState.targetDuration ?? EPISODE_DEFAULTS.targetDuration} 秒 ({((formState.targetDuration ?? EPISODE_DEFAULTS.targetDuration) / 60).toFixed(1)} 分钟)
                            </div>
                            <SwitchRow
                                icon={Lock}
                                label="锁定目标时长"
                                description="所有剧集强制使用此目标时长"
                                checked={formState.lockTargetDuration}
                                onCheckedChange={(v) => updateField("lockTargetDuration", v)}
                            />
                        </div>
                        <div className="rounded-xl border border-slate-200/70 bg-white px-4 py-4">
                            <SwitchRow
                                icon={Gauge}
                                label="高保真模式"
                                description="启用 Nano Banana Pro 进行更严格的角色一致性控制"
                                checked={formState.highFidelityMode}
                                onCheckedChange={(v) => updateField("highFidelityMode", v)}
                            />
                            <SwitchRow
                                icon={Lock}
                                label="锁定高保真模式"
                                description="强制所有剧集开启或关闭此模式"
                                checked={formState.lockHighFidelityMode}
                                onCheckedChange={(v) => updateField("lockHighFidelityMode", v)}
                            />
                        </div>
                    </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-sm">
                    <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <Sparkles className="h-4 w-4" />
                        音频与合规
                    </div>
                    <div className="grid gap-4">
                        <div className="rounded-xl border border-slate-200/70 bg-white px-4 py-4">
                            <CompactSelect
                                label="默认 TTS 模型"
                                value={formState.ttsModel}
                                options={ttsOptions}
                                onChange={(v) => updateField("ttsModel", v)}
                            />
                        </div>
                        <div className="rounded-xl border border-slate-200/70 bg-white px-4 py-4">
                            <SanitizationConfigPanel
                                value={series?.sanitizationConfig ?? null}
                                onChange={async (config) => {
                                    try {
                                        const res = await fetch(`/api/series/${seriesId}`, {
                                            method: "PATCH",
                                            headers: { "Content-Type": "application/json" },
                                            body: JSON.stringify({ sanitizationConfig: config }),
                                        });
                                        if (!res.ok) throw new Error("Failed to update sanitization config");
                                        toast.success("内容净化配置已保存");
                                        if (onRefreshSeries) {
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
    );
}
