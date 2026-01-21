import { useMemo } from "react";
import { ShieldCheck, Lock, Gauge, Monitor, Film, Clapperboard, Square, Sparkles } from "lucide-react";
import { CompactSelect, SwitchRow, useToast } from "@/components/ui";
import type { SeriesFormState } from "@/types/series";
import {
    VIDEO_MODELS,
    TTS_MODELS,
    IMAGE_GEN_MODELS,
    IMAGE_RESOLUTIONS,
    IMAGE_EDIT_MODELS
} from "@/lib/config/constants";
import { DURATION_OPTIONS } from "@/lib/episode/formConfig";
import { useActiveModels } from "@/hooks/useActiveModels";
import { ProductionStrategySelector } from "@/components/common/ProductionStrategySelector";
import { SanitizationConfigPanel } from "@/components/common/SanitizationConfigPanel";
import { EPISODE_DEFAULTS } from "@/lib/schemas/episodeSchemas";
import type { Series } from "@/types/episode";

interface SeriesProductionRulesProps {
    formState: SeriesFormState;
    updateField: <K extends keyof SeriesFormState>(key: K, value: SeriesFormState[K]) => void;
    series: Series | null;
    seriesId: string;
    onRefreshSeries?: () => Promise<void>;
}

export function SeriesProductionRules({ formState, updateField, series, seriesId, onRefreshSeries }: SeriesProductionRulesProps) {
    const toast = useToast();
    // Dynamic Model Loading
    const { models: activeImageGenModels } = useActiveModels("image");
    const { models: activeImageEditModels } = useActiveModels("image_edit");
    const { models: activeVideoModels } = useActiveModels("video");
    const { models: activeTTSModels } = useActiveModels("tts");

    const imageGenOptions = activeImageGenModels.length > 0
        ? activeImageGenModels.map(m => ({ value: m.id, label: m.name, badge: m.badge, description: m.description }))
        : IMAGE_GEN_MODELS;

    const imageEditOptions = activeImageEditModels.length > 0
        ? activeImageEditModels.map(m => ({ value: m.id, label: m.name, badge: m.badge, description: m.description }))
        : IMAGE_EDIT_MODELS;

    const videoOptions = activeVideoModels.length > 0
        ? activeVideoModels.map(m => ({ value: m.id, label: m.name, badge: m.badge, description: m.description }))
        : VIDEO_MODELS;

    const ttsOptions = activeTTSModels.length > 0
        ? activeTTSModels.map(m => ({ value: m.id, label: m.name, badge: m.badge, description: m.description }))
        : TTS_MODELS;

    const isVideoDisabled = formState.sandiaoMode;
    const headerMetrics = useMemo(() => {
        return [
            {
                label: "默认画面比例",
                value: formState.aspectRatio || "16:9",
                icon: Monitor,
            },
            {
                label: "目标时长",
                value: `${formState.targetDuration ?? EPISODE_DEFAULTS.targetDuration}s`,
                icon: Gauge,
            },
            {
                label: "主视频模型",
                value: videoOptions.find((item) => item.value === formState.videoModel)?.label || formState.videoModel,
                icon: Film,
            },
        ];
    }, [formState.aspectRatio, formState.targetDuration, formState.videoModel, videoOptions]);

    return (
        <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200/80 bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.9),_rgba(248,248,247,0.9))] p-6 shadow-sm">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="space-y-2">
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                            <ShieldCheck className="h-4 w-4" />
                            Production Blueprint
                        </div>
                        <h3 className="text-2xl font-semibold text-slate-900">系列生产规范</h3>
                        <p className="text-sm text-slate-600">
                            统一全系列技术规格、模型策略与输出标准，保持生产链路一致。
                        </p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                        {headerMetrics.map((metric) => (
                            <div key={metric.label} className="rounded-xl border border-slate-200 bg-white/70 px-4 py-3">
                                <div className="flex items-center gap-2 text-xs text-slate-500">
                                    <metric.icon className="h-3.5 w-3.5" />
                                    {metric.label}
                                </div>
                                <div className="text-base font-semibold text-slate-900">{metric.value}</div>
                            </div>
                        ))}
                    </div>
                </div>
                <div className="mt-6 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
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
                                options={[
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
                            <label className="text-sm font-medium text-slate-700">文案语气指南</label>
                            <textarea
                                placeholder="描述系列的整体语气风格，如：温暖治愈、紧张刺激、幽默轻松..."
                                value={formState.toneGuideline}
                                onChange={(e) => updateField("toneGuideline", e.target.value)}
                                className="mt-3 w-full min-h-[120px] rounded-lg border border-slate-200 bg-white/70 p-4 text-sm leading-relaxed text-slate-700 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200 transition-all"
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
                                        toast.success("Sanitize 配置已保存");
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
