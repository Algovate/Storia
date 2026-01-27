"use client";

import { supportsAudio } from "@/lib/video/modelCapabilities";

import { useState, useMemo } from "react";
import { Button, CompactSelect, SwitchRow, ChipSelector, Separator, LockedBadge, useToast, Input } from "@/components/ui";
import { Monitor, Smartphone, Square, Volume2, Mic, Sparkles, Loader2, Play } from "lucide-react";
import { ASPECT_RATIOS, VIDEO_MODELS, TTS_MODELS } from "@/lib/config/constants";
import type { Episode } from "@/types/episode";
import type { ScriptDetailLevel } from "@/types/script";
import { VOLCENGINE_VOICES } from "@/lib/adapters/tts/volcengineVoices";
import { useScriptDetailLevel } from "@/hooks/useScriptDetailLevel";
import { useActiveModels } from "@/hooks/useActiveModels";
import { useVideoModelCapabilities } from "@/hooks/useVideoModelCapabilities";
import { ProductionStrategySelector } from "@/components/common/ProductionStrategySelector";
import { SanitizationConfigPanel } from "@/components/common/SanitizationConfigPanel";
import { DURATION_OPTIONS } from "@/lib/episode/formConfig";
import { EPISODE_DEFAULTS } from "@/lib/schemas/episodeSchemas";
import { AudioGuard } from "@/components/common/AudioGuard";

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

const NARRATOR_VOICES = VOLCENGINE_VOICES.filter(v =>
    v.category === "narrator" || ["vc_shenyeboke_emo", "vc_yuanboxiaoshu", "vc_zhixingnvsheng"].includes(v.id)
);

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
    const isVideoDisabled = formState.sandiaoMode;

    const displayedVoices = showAllVoices ? NARRATOR_VOICES : NARRATOR_VOICES.slice(0, 4);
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

    const { models: activeTTSModels, isLoading: isLoadingTTS } = useActiveModels("tts");
    const ttsOptions = activeTTSModels.length > 0
        ? activeTTSModels.map(m => ({
            value: m.id,
            label: m.name,
            badge: m.badge,
            description: m.description
        }))
        : TTS_MODELS;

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
                    description: episode?.description || ""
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
                body: JSON.stringify({ voiceId, ttsEngine: "volcengine", text: "你好，这是旁白试听效果。" }),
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

    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-lg font-semibold">视听体验</h3>
                <p className="text-sm text-muted-foreground">视频生成参数与语音、音效配置</p>
            </div>

            <div className="grid gap-6">
                <div className="p-5 rounded-xl border bg-card shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium">剧本细节等级</p>
                            <p className="text-xs text-muted-foreground">控制剧本生成与解析的细节量</p>
                        </div>
                        <span className="text-[10px] text-muted-foreground">等级越高解析越详细</span>
                    </div>

                    <ProductionStrategySelector
                        currentAspectRatio={formState.aspectRatio}
                        // Use local episode value, or inherit if not set (though hooks usually set defaults)
                        value={formState.productionStrategy}
                        onChange={(v) => updateField("productionStrategy", v)}
                        // Locked if series has locked it
                        disabled={!!seriesLocks.productionStrategy}
                        onApply={(specs) => {
                            // If locked, Apply might be disabled in UI, but double check logic if needed
                            if (seriesLocks.productionStrategy) return;

                            // Apply logic for episode
                            if (specs.videoModel) updateField("videoModel", specs.videoModel);
                            // Note: imageResolution might need to be handled if added to episode form
                            toast.success("已应用优化配置");
                        }}
                        className="bg-card border-none shadow-none p-0"
                    />
                    <CompactSelect
                        label="等级"
                        value={detailLevel}
                        options={SCRIPT_DETAIL_OPTIONS}
                        onChange={(value) => setDetailLevel(value as ScriptDetailLevel)}
                    />
                    <p className="text-xs text-muted-foreground">
                        高细节等级会生成更详细的场景和分镜，有助于复杂动作/情绪戏；低等级适合快速梳理结构。
                    </p>
                </div>
                {/* Aspect Ratio */}
                <div className="p-5 rounded-xl border bg-card shadow-sm space-y-4">
                    <label className="text-sm font-medium flex items-center gap-2">
                        <Monitor className="h-4 w-4" /> 画面比例 {seriesLocks.aspectRatio && <LockedBadge />}
                    </label>
                    {!currentRatioSupported && availableAspectRatios.length > 0 && (
                        <div className="rounded-md border border-amber-200/70 bg-amber-50/50 dark:bg-amber-950/30 dark:border-amber-800 px-2.5 py-1.5 text-[10px] text-amber-700 dark:text-amber-300">
                            <p className="font-medium mb-0.5">当前比例不受支持</p>
                            <p className="opacity-80 text-[9px]">当前模型仅支持: {availableAspectRatios.map(r => r.value).join(", ")}</p>
                        </div>
                    )}
                    {supportedAspectRatios && supportedAspectRatios.length > 0 && (
                        <p className="text-[10px] text-muted-foreground/70">
                            当前模型支持: {supportedAspectRatios.join(", ")}
                        </p>
                    )}
                    <div className="grid grid-cols-3 gap-3">
                        {availableAspectRatios.map((ratio) => {
                            const Icon = getAspectRatioIcon(ratio.value);
                            const isSelected = formState.aspectRatio === ratio.value;
                            return (
                                <button
                                    key={ratio.value}
                                    onClick={() => updateField("aspectRatio", ratio.value)}
                                    disabled={!!seriesLocks.aspectRatio}
                                    className={`flex flex-col items-center justify-center gap-2 p-3 rounded-xl border transition-all ${isSelected
                                        ? "border-primary bg-primary/5 text-primary ring-1 ring-primary/20"
                                        : "border-border hover:bg-muted/50"
                                        } ${!!seriesLocks.aspectRatio ? "opacity-50 cursor-not-allowed" : ""}`}
                                >
                                    <Icon className={`h-6 w-6 ${isSelected ? "text-primary" : "text-muted-foreground"}`} />
                                    <span className="text-xs font-medium">{ratio.value}</span>
                                </button>
                            );
                        })}
                    </div>
                    {availableAspectRatios.length === 0 && (
                        <p className="text-xs text-muted-foreground">当前模型未指定支持的比例，显示所有选项</p>
                    )}
                </div>

                {/* Video Model */}
                <div className={`p-5 rounded-xl border bg-card shadow-sm space-y-4 ${isVideoDisabled ? "opacity-60" : ""}`}>
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <label className="text-sm font-medium">视频生成模型</label>
                            <div className="flex items-center gap-2">
                                {isVideoDisabled && <LockedBadge label="沙雕漫限制" />}
                                {seriesLocks.videoModel && <LockedBadge />}
                            </div>
                        </div>



                        <CompactSelect
                            label=""
                            value={formState.videoModel}
                            options={videoOptions}
                            onChange={(v) => updateField("videoModel", v)}
                            disabled={!!seriesLocks.videoModel || isVideoDisabled || isLoadingVideo}
                        />
                        {isVideoDisabled && (
                            <p className="text-xs text-muted-foreground">
                                沙雕漫模式默认不生成视频，如需视频请在创建时关闭该模式。
                            </p>
                        )}
                    </div>
                    {/* Target Duration */}
                    <div className="space-y-2 pt-1">
                        <label className="text-sm font-medium">目标视频时长</label>
                        <CompactSelect
                            label=""
                            value={String(formState.targetDuration || EPISODE_DEFAULTS.targetDuration)}
                            options={[...DURATION_OPTIONS]}
                            onChange={(v) => updateField("targetDuration", parseInt(v, 10))}
                            disabled={!!seriesLocks.targetDuration || isVideoDisabled}
                        />
                        <p className="text-xs text-muted-foreground">
                            {seriesLocks.targetDuration && <LockedBadge />} 智能导演将尝试把内容控制在该时长内。
                        </p>

                    </div>

                    <SwitchRow
                        icon={Square}
                        label={`单片段模式${seriesLocks.lockSingleClipMode ? " (已锁定)" : ""}`}
                        description="强制单个分镜生成连续的单视频片段，而非分段拼接"
                        checked={formState.singleClipMode}
                        onCheckedChange={(v) => updateField("singleClipMode", v)}
                        disabled={!!seriesLocks.lockSingleClipMode || isVideoDisabled}
                    />

                    {/* Reference Strategy Selector */}
                    <div className="space-y-2 pt-1">
                        <label className="text-sm font-medium">参考图策略</label>
                        <CompactSelect
                            label=""
                            value={formState.referenceStrategy}
                            options={[
                                { value: "SINGLE_FRAME", label: "单张起始帧", description: "仅使用起始帧，其余参考图转为文字提示" },
                                { value: "SMART_GRID", label: "智能拼图", description: "将所有参考图拼接为一张网格图作为视觉输入" }
                            ]}
                            onChange={(v) => updateField("referenceStrategy", v)}
                            disabled={isVideoDisabled}
                        />
                        <p className="text-xs text-muted-foreground">
                            智能拼图会将场景、道具、角色等参考图自动排版，以最大化视觉信息的传递。
                        </p>

                        {formState.referenceStrategy === "SMART_GRID" && (
                            <SwitchRow
                                icon={Square}
                                label="在拼图首位插入黑屏"
                                description="在生成的拼图左上角插入纯黑帧，这有助于某些模型更好地理解画面结构"
                                checked={formState.gridIncludeBlackFrame}
                                onCheckedChange={(v) => updateField("gridIncludeBlackFrame", v)}
                                disabled={isVideoDisabled}
                            />
                        )}
                    </div>

                    {!isVideoDisabled && supportsAudio(formState.videoModel) && (
                        <SwitchRow
                            icon={Volume2}
                            label="生成环境音效"
                            description="由 Seedance 模型在生成视频时一并生成音效"
                            checked={formState.enableModelAudio}
                            onCheckedChange={(v) => updateField("enableModelAudio", v)}
                        />
                    )}
                    <div className="space-y-2 pt-1">
                        <label className="text-sm font-medium">转场时长（秒）</label>
                        <div className="flex items-center gap-3">
                            <Input
                                type="number"
                                min={0}
                                max={2}
                                step={0.05}
                                value={formState.transitionDuration}
                                onChange={(e) => {
                                    const next = parseFloat(e.target.value);
                                    const safeValue = Number.isFinite(next) ? Math.min(Math.max(next, 0), 2) : 0;
                                    updateField("transitionDuration", safeValue);
                                }}
                                className="w-32"
                                disabled={isVideoDisabled}
                            />
                            <span className="text-xs text-muted-foreground">0 表示关闭转场</span>
                        </div>
                    </div>
                </div>

                {/* Audio & Narrator - Only show when audio is enabled */}
                <AudioGuard>
                    <div className="p-5 rounded-xl border bg-card shadow-sm space-y-6">
                        <div className="space-y-4">
                            <h4 className="font-medium flex items-center gap-2 text-sm"><Mic className="h-4 w-4" /> 配音与旁白</h4>

                            <CompactSelect label="语音模型" value={formState.ttsModel} options={ttsOptions} onChange={() => { }} disabled badge="创建后不可改" />
                            <ChipSelector label="旁白密度" options={NARRATION_PREFERENCES} value={formState.narrationPreference} onChange={(v) => updateField("narrationPreference", v as "auto" | "low" | "none")} />

                            <div className="space-y-3 pt-2">
                                <div className="flex items-center justify-between">
                                    <label className="text-sm font-medium">旁白音色</label>
                                    <button onClick={handleRecommendNarrator} disabled={isRecommendingNarrator} className="flex items-center gap-1.5 text-xs text-primary hover:underline disabled:opacity-50 transition-colors">
                                        {isRecommendingNarrator ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />} 智能推荐
                                    </button>
                                </div>

                                {narratorRecommendReason && (
                                    <div className="flex items-start gap-2 p-3 rounded-lg bg-primary/5 border border-primary/10">
                                        <Sparkles className="h-3.5 w-3.5 text-primary flex-shrink-0 mt-0.5" />
                                        <span className="text-xs text-primary/90 leading-relaxed">{narratorRecommendReason}</span>
                                    </div>
                                )}

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[300px] overflow-y-auto pr-1 custom-scrollbar">
                                    <button
                                        onClick={() => updateField("narratorVoiceId", "")}
                                        className={`flex items-center gap-3 p-3 rounded-lg text-left transition-all border ${formState.narratorVoiceId === ""
                                            ? "bg-primary/5 border-primary ring-1 ring-primary/20"
                                            : "bg-card hover:bg-muted/50 border-input"}`}
                                    >
                                        <div className={`p-2 rounded-full ${formState.narratorVoiceId === "" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                                            <Sparkles className="h-3.5 w-3.5" />
                                        </div>
                                        <span className="text-xs font-medium">自动匹配</span>
                                    </button>

                                    {displayedVoices.map((voice) => (
                                        <div key={voice.id} className={`flex items-center justify-between p-2 rounded-lg transition-all border ${formState.narratorVoiceId === voice.id
                                            ? "bg-primary/5 border-primary ring-1 ring-primary/20"
                                            : "bg-card hover:bg-muted/50 border-input"}`}>
                                            <button onClick={() => updateField("narratorVoiceId", voice.id)} className="flex items-center gap-3 flex-1 text-left min-w-0">
                                                <div className={`p-2 rounded-full flex-shrink-0 ${formState.narratorVoiceId === voice.id ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                                                    <Mic className="h-3.5 w-3.5" />
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="font-medium text-xs truncate">{voice.name}</div>
                                                    <div className="text-[10px] text-muted-foreground">{voice.gender === "male" ? "男声" : "女声"}</div>
                                                </div>
                                            </button>
                                            {/* Preview button */}
                                            <button onClick={() => handlePreviewVoice(voice.id)} disabled={previewingVoiceId === voice.id} className="p-2 rounded-md hover:bg-muted transition-colors flex-shrink-0">
                                                {previewingVoiceId === voice.id ? <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" /> : <Play className="h-3.5 w-3.5 text-muted-foreground" />}
                                            </button>
                                        </div>
                                    ))}
                                </div>

                                {NARRATOR_VOICES.length > 4 && (
                                    <Button variant="ghost" size="sm" onClick={() => setShowAllVoices(!showAllVoices)} className="w-full text-xs h-8">
                                        {showAllVoices ? "收起列表" : `显示全部 ${NARRATOR_VOICES.length} 种音色`}
                                    </Button>
                                )}
                            </div>
                        </div>

                        <Separator />

                        <SwitchRow
                            icon={Sparkles}
                            label="智能导演 BGM"
                            description="分析分镜情绪，自动生成并铺设背景音乐"
                            checked={formState.audioDirectorAutoGenerateBgm}
                            onCheckedChange={(v) => updateField("audioDirectorAutoGenerateBgm", v)}
                        />
                    </div>
                </AudioGuard>

                {/* Sanitization Config */}
                <div className="p-5 rounded-xl border bg-card shadow-sm">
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
                                if (!res.ok) throw new Error("保存内容净化配置失败");
                                toast.success("内容净化配置已保存");
                                // Refresh episode data
                                if (onRefreshEpisode) {
                                    await onRefreshEpisode();
                                }
                            } catch (error) {
                                console.error("更新内容净化配置失败:", error);
                                toast.error("保存内容净化配置失败");
                            } finally {
                                setIsUpdatingSanitization(false);
                            }
                        }}
                        parentConfig={linkedSeries?.sanitizationConfig ?? null}
                        globalConfig={{ enabled: false, min_length: 50, whitelist: { enabled: true } }}
                        level="episode"
                    />
                </div>
            </div>
        </div>
    );
}
