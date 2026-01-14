import { Lock, Cog, Square } from "lucide-react";
import { CompactSelect, SwitchRow, useToast } from "@/components/ui";
import type { SeriesFormState } from "@/types/series";
import {
    VIDEO_MODELS,
    TTS_MODELS,
    IMAGE_GEN_MODELS,
    IMAGE_RESOLUTIONS,
    IMAGE_EDIT_MODELS
} from "@/lib/constants";
import { DURATION_OPTIONS } from "@/lib/episodeFormConfig";
import { useActiveModels } from "@/hooks/useActiveModels";


import { ProductionStrategySelector } from "@/components/common/ProductionStrategySelector";
import { SanitizationConfigPanel } from "@/components/common/SanitizationConfigPanel";
import type { Series } from "@/types/episode";
import { useState } from "react";
interface SeriesProductionRulesProps {
    formState: SeriesFormState;
    updateField: <K extends keyof SeriesFormState>(key: K, value: SeriesFormState[K]) => void;
    series: Series | null;
    seriesId: string;
    onRefreshSeries?: () => Promise<void>;
}

export function SeriesProductionRules({ formState, updateField, series, seriesId, onRefreshSeries }: SeriesProductionRulesProps) {
    const toast = useToast();
    const [isUpdatingSanitization, setIsUpdatingSanitization] = useState(false);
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

    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-lg font-semibold">生产规范</h3>
                <p className="text-sm text-muted-foreground">制定硬性生产标准与锁定参数</p>
            </div>

            <div className="p-4 rounded-lg bg-primary/5 border border-primary/10 flex items-start gap-3">
                <Lock className="h-5 w-5 text-primary mt-0.5" />
                <div className="space-y-1">
                    <h4 className="text-sm font-medium text-primary">关于参数锁定</h4>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                        开启“锁定”开关后，该参数将强制应用到本系列下的所有剧集项目中，且在项目中不可修改。这有助于保持全系列的技术规格统一。
                    </p>
                </div>
            </div>
            {/* Production Strategy Selector */}
            <div className="p-6 rounded-xl border bg-card shadow-sm space-y-4">
                <ProductionStrategySelector
                    currentAspectRatio={formState.aspectRatio}
                    value={formState.productionStrategy}
                    onChange={(v) => updateField("productionStrategy", v)}
                    onApply={(specs) => {
                        updateField("imageResolution", specs.imageResolution);
                        if (specs.videoModel) updateField("videoModel", specs.videoModel);
                    }}
                />
                <SwitchRow
                    icon={Lock}
                    label="锁定优化策略"
                    description="强制所有剧集使用此优化策略"
                    checked={formState.lockProductionStrategy}
                    onCheckedChange={(v) => updateField("lockProductionStrategy", v)}
                />
            </div>


            <div className="p-6 rounded-xl border bg-card shadow-sm grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Image Model Lock */}
                <div className="space-y-4">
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

                {/* Image Edit Model Lock */}
                <div className="space-y-4">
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

                {/* Video Model Lock */}
                <div className={`space-y-4 ${isVideoDisabled ? "opacity-60" : ""}`}>
                    <CompactSelect
                        label="视频生成模型"
                        value={formState.videoModel}
                        options={videoOptions}
                        onChange={(v) => updateField("videoModel", v)}
                        disabled={isVideoDisabled}
                    />
                    {isVideoDisabled && (
                        <div className="flex items-center gap-2">
                            <span className="text-[11px] text-muted-foreground">视频模型</span>
                            <span className="text-[11px] text-amber-600 bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 rounded">
                                沙雕漫限制
                            </span>
                        </div>
                    )}
                    {isVideoDisabled && (
                        <p className="text-xs text-muted-foreground">
                            沙雕漫模式默认不生成视频，关闭该模式后可配置视频模型。
                        </p>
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

                    <div className="pt-2 border-t border-border/50 space-y-4">
                        <SwitchRow
                            icon={Square}
                            label="单镜头生成模式 (默认)"
                            description="强制单个分镜生成连续的单视频片段，而非拼接多片段"
                            checked={formState.singleClipMode}
                            onCheckedChange={(v) => updateField("singleClipMode", v)}
                            disabled={isVideoDisabled}
                        />
                        <SwitchRow
                            icon={Lock}
                            label="锁定单镜头模式"
                            description="强制所有剧集遵循此设置"
                            checked={formState.lockSingleClipMode}
                            onCheckedChange={(v) => updateField("lockSingleClipMode", v)}
                            disabled={isVideoDisabled}
                        />
                    </div>
                </div>

                {/* Resolution Lock */}
                <div className="space-y-4">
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

                {/* High Fidelity Lock */}
                <div className="space-y-4">
                    <SwitchRow
                        icon={Cog}
                        label="高保真模式 (High Fidelity)"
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


                {/* Target Duration */}
                <div className="space-y-4">
                    <div>
                        <CompactSelect
                            label="默认目标时长"
                            value={String(formState.targetDuration ?? 90)}
                            options={DURATION_OPTIONS.map(opt => ({
                                value: opt.value,
                                label: `${opt.label} (${opt.sublabel})`,
                                badge: opt.badge,
                            }))}
                            onChange={(v) => updateField("targetDuration", parseInt(v, 10))}
                        />
                        <div className="mt-1.5 text-xs text-muted-foreground">
                            当前设置: {formState.targetDuration ?? 90} 秒 ({((formState.targetDuration ?? 90) / 60).toFixed(1)} 分钟)
                        </div>
                    </div>
                    <SwitchRow
                        icon={Lock}
                        label="锁定目标时长"
                        description="所有剧集强制使用此目标时长"
                        checked={formState.lockTargetDuration}
                        onCheckedChange={(v) => updateField("lockTargetDuration", v)}
                    />
                </div>

                {/* Aspect Ratio */}
                <div className="space-y-4">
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
            </div>

            <div className="p-6 rounded-xl border bg-card shadow-sm space-y-6">
                <h4 className="text-sm font-medium">音频规范</h4>
                <CompactSelect
                    label="默认 TTS 模型"
                    value={formState.ttsModel}
                    options={ttsOptions}
                    onChange={(v) => updateField("ttsModel", v)}
                />
                <div className="space-y-3">
                    <label className="text-sm font-medium text-muted-foreground">文案语气指南</label>
                    <textarea
                        placeholder="描述系列的整体语气风格，如：温暖治愈、紧张刺激、幽默轻松..."
                        value={formState.toneGuideline}
                        onChange={(e) => updateField("toneGuideline", e.target.value)}
                        className="w-full min-h-[120px] p-4 rounded-lg border border-input bg-background/50 focus:bg-background text-sm leading-relaxed resize-y focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                    />
                </div>
            </div>

            {/* Sanitization Config */}
            <div className="p-6 rounded-xl border bg-card shadow-sm">
                <SanitizationConfigPanel
                    value={series?.sanitizationConfig ?? null}
                    onChange={async (config) => {
                        setIsUpdatingSanitization(true);
                        try {
                            const res = await fetch(`/api/series/${seriesId}`, {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ sanitizationConfig: config }),
                            });
                            if (!res.ok) throw new Error("Failed to update sanitization config");
                            toast.success("Sanitize 配置已保存");
                            // Refresh series data
                            if (onRefreshSeries) {
                                await onRefreshSeries();
                            }
                        } catch (error) {
                            console.error("Failed to update sanitization config:", error);
                            toast.error("保存配置失败");
                        } finally {
                            setIsUpdatingSanitization(false);
                        }
                    }}
                    globalConfig={{ enabled: false, min_length: 50, whitelist: { enabled: true } }}
                    level="series"
                />
            </div>
        </div >
    );
}
