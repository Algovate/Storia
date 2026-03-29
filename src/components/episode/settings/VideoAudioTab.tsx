"use client";

import { supportsAudio } from "@/lib/video/modelCapabilities";

import { useState, useMemo } from "react";
import { Button, CompactSelect, SwitchRow, ChipSelector, Separator, LockedBadge, useToast, Input } from "@/components/ui";
import { Monitor, Smartphone, Square, Volume2, Mic, Sparkles, Loader2, Play } from "lucide-react";
import { ASPECT_RATIOS, VIDEO_MODELS } from "@/lib/config/constants";
import type { Episode } from "@/types/episode";
import type { ScriptDetailLevel } from "@/types/script";
import { VOLCENGINE_VOICES } from "@/lib/adapters/tts/volcengineVoices";
import { MINIMAX_VOICES } from "@/lib/adapters/tts/minimaxVoices";
import { useScriptDetailLevel } from "@/hooks/useScriptDetailLevel";
import { useActiveModels } from "@/hooks/useActiveModels";
import { useVideoModelCapabilities } from "@/hooks/useVideoModelCapabilities";
import { ProductionStrategySelector } from "@/components/common/ProductionStrategySelector";
import { SanitizationConfigPanel } from "@/components/common/SanitizationConfigPanel";
import { DURATION_OPTIONS } from "@/lib/episode/formConfig";
import { EPISODE_DEFAULTS } from "@/lib/schemas/episodeSchemas";
import { AudioGuard } from "@/components/common/AudioGuard";
import {
    PANELING_STRATEGY_SELECT_OPTIONS,
    type PanelingStrategy,
} from "@/lib/story/panelingStrategy";

import { SettingsFormState } from "@/hooks/useEpisodeSettings";

interface VideoAudioTabProps {
    formState: SettingsFormState;
    seriesLocks: Record<string, any>;
    updateField: <K extends keyof SettingsFormState>(field: K, value: SettingsFormState[K]) => void;
    episode: Episode | null;
    linkedSeries?: { sanitizationConfig?: any } | null;
    onRefreshEpisode?: () => Promise<void>;
}

const NARRATION_PREFERENCES = [
    { value: "auto", label: "自动" },
    { value: "low", label: "少旁白" },
    { value: "none", label: "无旁白" },
];

const SCRIPT_DETAIL_OPTIONS = [
    { value: "low", label: "低 - 概述", description: "快速解析，关注核心场景" },
    { value: "medium", label: "中 - 推荐", description: "平衡场景细节与对话" },
    { value: "high", label: "高 - 动作/情绪", description: "详细解析，包含镜头和情绪提示" },
];

export function VideoAudioTab({ formState, seriesLocks, updateField, episode, linkedSeries, onRefreshEpisode }: VideoAudioTabProps) {
    const toast = useToast();
    const [isUpdatingSanitization, setIsUpdatingSanitization] = useState(false);
    const [showAllVoices, setShowAllVoices] = useState(false);
    const [isRecommendingNarrator, setIsRecommendingNarrator] = useState(false);
    const [narratorRecommendReason, setNarratorRecommendReason] = useState("");
    const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(null);

    // Resolve narrator voice engine from current episode model selection
    const narratorTtsEngine = useMemo<"minimax" | "volcengine">(
        () => formState.ttsModel.includes("minimax") ? "minimax" : "volcengine",
        [formState.ttsModel]
    );

    // Dynamically filter narrator voices based on TTS engine
    const narratorVoices = useMemo(() => {
        const baseVoices = narratorTtsEngine === "minimax" ? MINIMAX_VOICES : VOLCENGINE_VOICES;

        return baseVoices.filter(v =>
            v.category === "narrator" ||
            (narratorTtsEngine === "minimax"
                ? ["female-tianmei", "female-shaonv", "female-yujie", "female-chengshu", "Chinese (Mandarin)_Reliable_Executive"].includes(v.id)
                : ["vc_shenyeboke_emo", "vc_yuanboxiaoshu", "vc_zhixingnvsheng"].includes(v.id))
        );
    }, [narratorTtsEngine]);

    const displayedVoices = showAllVoices ? narratorVoices : narratorVoices.slice(0, 4);
    const { detailLevel, setDetailLevel } = useScriptDetailLevel(episode?.id);

    // Fetch active video models dynamically
    const { models: activeVideoModels, isLoading: isLoadingVideo } = useActiveModels("video", { withCapabilities: true });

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

    // Check if current aspect ratio is supported, if not, suggest first available
    const currentRatioSupported = useMemo(() => {
        if (!supportedAspectRatios || supportedAspectRatios.length === 0) return true;
        return supportedAspectRatios.includes(formState.aspectRatio);
    }, [supportedAspectRatios, formState.aspectRatio]);
    const videoOptions = activeVideoModels.length > 0
        ? activeVideoModels.map(m => ({
            value: m.id,
            label: m.name,
            badge: m.badge,
            description: m.description
        }))
        : VIDEO_MODELS;



    function getAspectRatioIcon(ratio: string) {
        if (ratio === "16:9") return Monitor;
        if (ratio === "9:16") return Smartphone;
        return Square;
    }

    async function handleRecommendNarrator() {
        setIsRecommendingNarrator(true);
        setNarratorRecommendReason("");
        try {
            const res = await fetch("/api/voice/narrator-recommend", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    representationType: formState.representationType,
                    stylePreset: formState.stylePreset,
                    styleDetail: formState.styleDetail,
                    description: episode?.description || "",
                    ttsEngine: narratorTtsEngine
                }),
            });
            if (res.ok) {
                const data = await res.json();
                if (data.recommendations?.[0]) {
                    const top = data.recommendations[0];
                    updateField("narratorVoiceId", top.voiceId);
                    setNarratorRecommendReason(top.reason || data.analysis || "");
                    toast.success(`智能推荐：${top.voiceName}`);
                } else {
                    toast.error("暂无推荐结果");
                }
            } else {
                toast.error("智能推荐失败");
            }
        } catch {
            toast.error("智能推荐失败");
        } finally {
            setIsRecommendingNarrator(false);
        }
    }

    async function handlePreviewVoice(voiceId: string) {
        setPreviewingVoiceId(voiceId);
        try {
            const res = await fetch("/api/voice/preview", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ voiceId, ttsEngine: narratorTtsEngine, text: "你好，这是旁白试听效果。" }),
            });
            if (res.ok) {
                const blob = await res.blob();
                const audio = new Audio(URL.createObjectURL(blob));
                await audio.play();
            } else {
                toast.error("试听失败");
            }
        } catch {
            toast.error("试听失败");
        } finally {
            setPreviewingVoiceId(null);
        }
    }

    const previewVoiceId = formState.narratorVoiceId
        || narratorVoices[0]?.id
        || (narratorTtsEngine === "minimax" ? "female-tianmei" : "zh_male_guangbo_base");

    return (
        <div className="space-y-4">
            <div>
                <h3 className="text-lg font-semibold">视听体验</h3>
                <p className="text-xs text-muted-foreground">视频生成参数与语音、音效配置</p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
                {/* Left Column: Video Settings */}
                <div className="space-y-4">
                    <div className="p-4 rounded-xl border bg-card/50 space-y-4 h-full">
                        <div className="flex items-center gap-2 mb-2">
                            <Monitor className="h-4 w-4 text-primary" />
                            <h4 className="font-medium text-sm">视频生成</h4>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <label className="text-xs font-medium">分镜策略 {seriesLocks.panelingStrategy && <LockedBadge />}</label>
                                <CompactSelect
                                    label=""
                                    value={formState.panelingStrategy}
                                    options={PANELING_STRATEGY_SELECT_OPTIONS}
                                    onChange={(v) => updateField("panelingStrategy", v as PanelingStrategy)}
                                    disabled={!!seriesLocks.panelingStrategy}
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-medium">画面比例 {seriesLocks.aspectRatio && <LockedBadge />}</label>
                                <div className="grid grid-cols-3 gap-1">
                                    {availableAspectRatios.map((ratio) => {
                                        const isSelected = formState.aspectRatio === ratio.value;
                                        return (
                                            <button
                                                key={ratio.value}
                                                onClick={() => updateField("aspectRatio", ratio.value)}
                                                disabled={!!seriesLocks.aspectRatio}
                                                className={`text-[10px] py-1.5 rounded-md border transition-all ${isSelected
                                                    ? "border-primary bg-primary/10 text-primary font-medium"
                                                    : "border-border hover:bg-muted/50 text-muted-foreground"
                                                    }`}
                                            >
                                                {ratio.value}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-medium">目标时长</label>
                                <CompactSelect
                                    label=""
                                    value={String(formState.targetDuration || EPISODE_DEFAULTS.targetDuration)}
                                    options={[...DURATION_OPTIONS]}
                                    onChange={(v) => updateField("targetDuration", parseInt(v, 10))}
                                    disabled={!!seriesLocks.targetDuration}
                                />
                            </div>
                        </div>


                        <div className="space-y-1">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-medium">视频模型</label>
                                <div className="flex items-center gap-1">
                                    {seriesLocks.videoModel && <LockedBadge />}
                                </div>
                            </div>
                            <CompactSelect
                                label=""
                                value={formState.videoModel}
                                options={videoOptions}
                                onChange={(v) => updateField("videoModel", v)}
                                disabled={!!seriesLocks.videoModel || isLoadingVideo}
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-medium">转场时长 (秒)</label>
                            <div className="flex items-center gap-2">
                                <Input
                                    type="number"
                                    min={0}
                                    max={2}
                                    step={0.1}
                                    value={formState.transitionDuration}
                                    onChange={(e) => {
                                        const next = parseFloat(e.target.value);
                                        const safeValue = Number.isFinite(next) ? Math.min(Math.max(next, 0), 2) : 0;
                                        updateField("transitionDuration", safeValue);
                                    }}
                                    className="h-8 text-xs py-1"
                                />
                                <span className="text-[10px] text-muted-foreground whitespace-nowrap">0 = 关闭</span>
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-medium">兼容参考策略（旧）</label>
                            <CompactSelect
                                label=""
                                value={formState.referenceStrategy}
                                options={[
                                    { value: "SINGLE_FRAME", label: "单张起始帧", description: "仅使用起始帧" },
                                    { value: "SMART_GRID", label: "智能拼图", description: "拼接为网格图" },
                                    { value: "OMNI_REF", label: "OmniRef Prompt", description: "在线生成使用 OmniRef 提示词" },
                                    { value: "MULTI_REFERENCE", label: "多图参考", description: "多张独立参考图（模型支持时）" }
                                ]}
                                onChange={(v) => updateField("referenceStrategy", v)}
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <label className="text-xs font-medium">提示词策略</label>
                                <CompactSelect
                                    label=""
                                    value={formState.promptStrategy}
                                    options={[
                                        { value: "AUTO_TEMPLATE", label: "自动模板", description: "按模型自动选择模板" },
                                        { value: "OMNI_REF", label: "OmniRef", description: "使用 OmniRef 结构化提示词" }
                                    ]}
                                    onChange={(v) => updateField("promptStrategy", v as "AUTO_TEMPLATE" | "OMNI_REF")}
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-medium">参考输入模式</label>
                                <CompactSelect
                                    label=""
                                    value={formState.referenceInputMode}
                                    options={[
                                        { value: "SINGLE_IMAGE", label: "单图", description: "输入单张参考图" },
                                        { value: "MULTI_IMAGE", label: "多图", description: "输入多张独立参考图（支持时）" }
                                    ]}
                                    onChange={(v) => updateField("referenceInputMode", v as "SINGLE_IMAGE" | "MULTI_IMAGE")}
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <label className="text-xs font-medium">单图来源</label>
                                <CompactSelect
                                    label=""
                                    value={formState.singleImageSource}
                                    options={[
                                        { value: "RAW_FRAME", label: "原始帧", description: "使用原始起始图" },
                                        { value: "SMART_GRID", label: "智能拼图", description: "拼接为单图后输入" }
                                    ]}
                                    onChange={(v) => updateField("singleImageSource", v as "RAW_FRAME" | "SMART_GRID")}
                                    disabled={formState.referenceInputMode !== "SINGLE_IMAGE"}
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-medium">多模态引用</label>
                                <CompactSelect
                                    label=""
                                    value={formState.mediaReferencePolicy}
                                    options={[
                                        { value: "MULTI_MODAL", label: "图+视频+音频", description: "OmniRef 注入多模态引用" },
                                        { value: "IMAGE_ONLY", label: "仅图像", description: "只使用图像参考" }
                                    ]}
                                    onChange={(v) => updateField("mediaReferencePolicy", v as "IMAGE_ONLY" | "MULTI_MODAL")}
                                />
                            </div>
                        </div>

                        <div className="space-y-2 pt-1 border-t border-border/50">
                            <div className="space-y-1">
                                <label className="text-xs font-medium">剧本细节等级</label>
                                <CompactSelect
                                    label=""
                                    value={detailLevel}
                                    options={SCRIPT_DETAIL_OPTIONS}
                                    onChange={(value) => setDetailLevel(value as ScriptDetailLevel)}
                                />
                            </div>
                        </div>
                        <div className="space-y-2 pt-1">
                            <div className="space-y-1">
                                <label className="text-xs font-medium">生成引擎 {seriesLocks.lockGenerationEngine && <LockedBadge />}</label>
                                <CompactSelect
                                    label=""
                                    value={formState.generationEngine}
                                    options={[
                                        { value: "native", label: "原生单段", description: "单分镜生成单段视频" },
                                        { value: "stitched", label: "分段拼接", description: "允许分段生成后拼接" }
                                    ]}
                                    onChange={(v) => updateField("generationEngine", v as "native" | "stitched")}
                                    disabled={!!seriesLocks.lockGenerationEngine}
                                />
                            </div>
                            {supportsAudio(formState.videoModel) && (
                                <SwitchRow
                                    icon={Volume2}
                                    label="生成环境音效 (Seedance)"
                                    description=""
                                    checked={formState.enableModelAudio}
                                    onCheckedChange={(v) => updateField("enableModelAudio", v)}
                                />
                            )}
                            <SwitchRow
                                icon={Square}
                                label="在网格图前添加黑帧"
                                description="生成分镜时间轴网格时，在第一张参考图前插入黑色帧"
                                checked={formState.gridIncludeBlackFrame}
                                onCheckedChange={(v) => updateField("gridIncludeBlackFrame", v)}
                            />
                        </div>
                    </div>
                </div>

                {/* Right Column: Audio & Narrator */}
                <div className="space-y-4">
                    <AudioGuard>
                        <div className="p-4 rounded-xl border bg-card/50 space-y-4">
                            <div className="flex items-center gap-2 mb-2">
                                <Mic className="h-4 w-4 text-primary" />
                                <h4 className="font-medium text-sm">配音与旁白</h4>
                            </div>

                            <div className="grid grid-cols-2 gap-3">

                                <div className="space-y-1">
                                    <label className="text-xs font-medium">旁白密度</label>
                                    <CompactSelect
                                        label=""
                                        value={formState.narrationPreference}
                                        options={NARRATION_PREFERENCES}
                                        onChange={(v) => updateField("narrationPreference", v as "auto" | "low" | "none")}
                                    />
                                </div>
                            </div>

                            <div className="space-y-1">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-medium">旁白音色</label>
                                    <button onClick={handleRecommendNarrator} disabled={isRecommendingNarrator} className="text-[10px] flex items-center gap-1 text-primary hover:underline">
                                        {isRecommendingNarrator ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : <Sparkles className="h-2.5 w-2.5" />} 推荐
                                    </button>
                                </div>
                                {narratorRecommendReason && (
                                    <div className="text-[10px] p-2 mb-2 bg-primary/5 rounded border border-primary/10 text-primary/80">
                                        {narratorRecommendReason}
                                    </div>
                                )}
                                <div className="flex items-center gap-2">
                                    <div className="flex-1">
                                        <CompactSelect
                                            label=""
                                            value={formState.narratorVoiceId}
                                            options={[
                                                { value: "", label: "自动匹配", badge: "推荐", description: "根据剧情风格自动选择" },
                                                ...narratorVoices.map(v => ({
                                                    value: v.id,
                                                    label: v.name,
                                                    badge: v.gender === "male" ? "男" : "女",
                                                    description: v.description
                                                }))
                                            ]}
                                            onChange={(v) => updateField("narratorVoiceId", v)}
                                        />
                                    </div>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-9 w-9 shrink-0 border border-input rounded-xl hover:bg-muted"
                                        onClick={() => handlePreviewVoice(previewVoiceId)}
                                        disabled={!previewVoiceId}
                                        title="试听"
                                    >
                                        {previewingVoiceId === previewVoiceId ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <Play className="h-4 w-4" />}
                                    </Button>
                                </div>
                            </div>

                            <div className="pt-2 border-t border-border/50">

                            </div>
                        </div>
                    </AudioGuard>

                    {/* Sanitization Config */}
                    <div className="p-4 rounded-xl border bg-card/50 shadow-sm">
                        <SanitizationConfigPanel
                            value={episode?.sanitizationConfig ?? null}
                            onChange={async (config) => {
                                if (!episode?.id) return;
                                setIsUpdatingSanitization(true);
                                try {
                                    const res = await fetch(`/api/episodes/${episode.id}`, {
                                        method: "PATCH",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({ sanitizationConfig: config }),
                                    });
                                    if (!res.ok) throw new Error("保存失败");
                                    toast.success("配置已保存");
                                    if (onRefreshEpisode) await onRefreshEpisode();
                                } catch { toast.error("保存失败"); }
                                finally { setIsUpdatingSanitization(false); }
                            }}
                            parentConfig={linkedSeries?.sanitizationConfig ?? null}
                            globalConfig={{ enabled: false, min_length: 50, whitelist: { enabled: true } }}
                            level="episode"
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}
