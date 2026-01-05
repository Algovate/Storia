"use client";

import { useState, use } from "react";
import { useRouter } from "next/navigation";
import { Button, useToast, ConfirmDialog, Tabs, TabsList, TabsTrigger, TabsContent, CompactSelect, SwitchRow, ChipSelector } from "@/components/ui";
import { ProjectHeader } from "@/components/project";
import { UnboundAssetsSection } from "@/components/project/UnboundAssetsSection";
import { LinkedAssetsSection } from "@/components/project/LinkedAssetsSection";
import {
    Loader2, Save, Palette, Video, Cog, Monitor, Smartphone, Square,
    Sparkles, Volume2, Mic, Play, ShieldCheck, ShieldOff, AlertTriangle, Layers, RefreshCw, ChevronDown
} from "lucide-react";
import { ASPECT_RATIOS } from "@/lib/constants";
import { REPRESENTATION_TYPES, STYLE_PRESET_CATALOG, getRepresentationTypeLabel, getStylePreset, type RepresentationType } from "@/lib/styleProfiles";
import { ProjectStatus } from "@prisma/client";
import { VOLCENGINE_VOICES } from "@/lib/ttsAdapters/volcengineVoices";
import { useProjectSettings } from "@/hooks/useProjectSettings";

interface SettingsPageProps {
    params: Promise<{ id: string }>;
}

// Model options
const VIDEO_MODELS = [
    { value: "local-ffmpeg", label: "镜头动效", badge: "快速", description: "基于镜头运动参数生成" },
    { value: "volcengine-seedance", label: "豆包 Seedance 1.5", badge: "推荐", description: "最高品质，首尾帧约束" },
    { value: "volcengine-seedance-pro-fast", label: "豆包 Seedance 1.0", badge: "极速", description: "快速生成，无首尾帧" },
    { value: "sora2", label: "OpenAI Sora 2", badge: "官方", description: "OpenAI 官方 API" },
    // GPTProto 智能适配器 - 自动选择最优 API
    { value: "gptproto-sora2", label: "Sora 2 智能", badge: "4-25s", description: "自动选择最优 API 格式" },
    { value: "gptproto-sora2-pro", label: "Sora 2 Pro 智能", badge: "高质量", description: "自动选择最优 API 格式" },
    // GPTProto 显式格式适配器
    { value: "gptproto-sora2-official", label: "Sora 2 Official", badge: "4-12s", description: "FormData 上传，本地图片" },
    { value: "gptproto-sora2-pro-official", label: "Sora 2 Pro Official", badge: "4-12s", description: "FormData 上传，高质量" },
    { value: "gptproto-sora2-v3", label: "Sora 2 V3", badge: "4-12s", description: "JSON API，公网图片URL" },
    { value: "gptproto-sora2-pro-v3", label: "Sora 2 Pro V3", badge: "4-12s", description: "JSON API，公网图片URL，高质量" },
    { value: "gptproto-sora2-reverse", label: "Sora 2 长视频", badge: "10-15s", description: "长视频 + 角色一致性" },
    { value: "gptproto-sora2-pro-reverse", label: "Sora 2 Pro 长视频", badge: "10-25s", description: "最长 25 秒 + 角色一致性" },
];

const TTS_MODELS = [
    { value: "volcengine", label: "火山引擎", badge: "推荐", description: "豆包语音大模型" },
    { value: "gemini", label: "Gemini", badge: "备选", description: "Google Gemini TTS" },
];

const IMAGE_GEN_MODELS = [
    { value: "gemini", label: "Gemini 3 Pro Image", badge: "推荐", description: "多模态理解，高一致性" },
    { value: "doubao", label: "豆包·即梦", badge: "火山引擎", description: "风格化能力强" },
];

const NARRATION_PREFERENCES = [
    { value: "auto", label: "自动" },
    { value: "low", label: "少旁白" },
    { value: "none", label: "无旁白" },
];

const NARRATOR_VOICES = VOLCENGINE_VOICES.filter(v =>
    v.category === "narrator" || ["vc_shenyeboke_emo", "vc_yuanboxiaoshu", "vc_zhixingnvsheng"].includes(v.id)
);

export default function SettingsPage({ params }: SettingsPageProps) {
    const { id: projectId } = use(params);
    const router = useRouter();
    const toast = useToast();

    const { project, seriesList, isLoading, isSaving, isSyncing, hasChanges, formState, updateField, save, discard, syncSeries, updateSeriesLink, refreshProject } = useProjectSettings(projectId);

    const [activeTab, setActiveTab] = useState("image");
    const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
    const [isResetting, setIsResetting] = useState(false);
    const [showAllVoices, setShowAllVoices] = useState(false);
    const [isRecommendingNarrator, setIsRecommendingNarrator] = useState(false);
    const [narratorRecommendReason, setNarratorRecommendReason] = useState("");
    const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(null);

    async function handleResetProject() {
        setIsResetting(true);
        try {
            const res = await fetch(`/api/projects/${projectId}/reset`, { method: "POST" });
            if (!res.ok) throw new Error("Failed to reset project");
            toast.success("项目已清空");
            setIsResetDialogOpen(false);
            router.refresh();
            window.location.reload();
        } catch {
            toast.error("清空项目失败");
        } finally {
            setIsResetting(false);
        }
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
                    description: project?.description || ""
                }),
            });
            if (res.ok) {
                const data = await res.json();
                if (data.recommendations?.[0]) {
                    const top = data.recommendations[0];
                    updateField("narratorVoiceId", top.voiceId);
                    setNarratorRecommendReason(top.reason || data.analysis || "");
                    toast.success(`AI推荐: ${top.voiceName}`);
                }
            } else {
                toast.error("AI推荐失败");
            }
        } catch {
            toast.error("AI推荐失败");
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
                const data = await res.json();
                const audio = new Audio(`data:audio/${data.format === "mp3" ? "mpeg" : data.format};base64,${data.audio}`);
                audio.play();
            } else {
                toast.error("试听失败");
            }
        } catch {
            toast.error("试听失败");
        } finally {
            setPreviewingVoiceId(null);
        }
    }

    function getAspectRatioIcon(ratio: string) {
        if (ratio === "16:9") return Monitor;
        if (ratio === "9:16") return Smartphone;
        return Square;
    }

    const displayedVoices = showAllVoices ? NARRATOR_VOICES : NARRATOR_VOICES.slice(0, 4);
    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-background">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="h-screen w-full bg-background flex flex-col overflow-hidden">
            <ProjectHeader projectId={projectId} projectName={project?.name} />

            <main className="flex-1 overflow-auto">
                {/* Compact Header */}
                <div className="border-b bg-gradient-to-r from-primary/5 via-transparent to-transparent">
                    <div className="max-w-4xl mx-auto px-4 py-4">
                        <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-primary/10">
                                <Cog className="h-5 w-5 text-primary" />
                            </div>
                            <div>
                                <div className="flex items-center gap-2">
                                    <h1 className="text-lg font-semibold">项目设置</h1>
                                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${project?.status === ProjectStatus.INIT ? "bg-yellow-500/10 text-yellow-600" :
                                        project?.status === ProjectStatus.DONE ? "bg-green-500/10 text-green-600" : "bg-blue-500/10 text-blue-600"
                                        }`}>
                                        {project?.status || "-"}
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    {getRepresentationTypeLabel(formState.representationType)}
                                    {formState.stylePreset && ` · ${getStylePreset(formState.representationType, formState.stylePreset)?.label || formState.stylePreset}`}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Tabs Content */}
                <div className="max-w-4xl mx-auto px-4 py-4">
                    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                        <TabsList className="w-full grid grid-cols-3 mb-4">
                            <TabsTrigger value="image" className="gap-1.5 text-xs"><Palette className="h-3.5 w-3.5" />画面设置</TabsTrigger>
                            <TabsTrigger value="video" className="gap-1.5 text-xs"><Video className="h-3.5 w-3.5" />视频/音频</TabsTrigger>
                            <TabsTrigger value="advanced" className="gap-1.5 text-xs"><Cog className="h-3.5 w-3.5" />高级选项</TabsTrigger>
                        </TabsList>

                        {/* Image Settings Tab */}
                        <TabsContent value="image" className="space-y-4 mt-0">
                            <div className="p-4 rounded-xl bg-card/50 border space-y-4">
                                <ChipSelector
                                    label="表现类型"
                                    options={REPRESENTATION_TYPES.map(t => ({ value: t.value, label: t.label }))}
                                    value={formState.representationType}
                                    onChange={(v) => { updateField("representationType", v as RepresentationType); updateField("stylePreset", null); }}
                                    note="必选"
                                />
                                <ChipSelector
                                    label="类型内风格"
                                    options={STYLE_PRESET_CATALOG[formState.representationType].map(p => ({ value: p.id, label: p.label }))}
                                    value={formState.stylePreset}
                                    onChange={(v) => updateField("stylePreset", v)}
                                    allowNull
                                    note="可选"
                                />
                                <div className="space-y-1.5">
                                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">细化描述</label>
                                    <input
                                        type="text"
                                        placeholder="例如：noir lighting, gritty texture..."
                                        value={formState.styleDetail}
                                        onChange={(e) => updateField("styleDetail", e.target.value)}
                                        className="w-full h-9 px-3 rounded-lg border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                                    />
                                </div>
                            </div>

                            <div className="p-4 rounded-xl bg-card/50 border space-y-4">
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">负向提示词</label>
                                        <button
                                            onClick={() => updateField("globalNegativePrompt", "text, speech bubbles, watermark, blurry, low quality, distorted, ugly, extra limbs, bad anatomy")}
                                            className="text-[10px] text-primary hover:underline"
                                        >填入推荐</button>
                                    </div>
                                    <textarea
                                        placeholder="例如：text, speech bubbles, watermark..."
                                        value={formState.globalNegativePrompt}
                                        onChange={(e) => updateField("globalNegativePrompt", e.target.value)}
                                        className="w-full min-h-[60px] p-3 rounded-lg border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-y"
                                    />
                                </div>
                                <CompactSelect
                                    label="图像生成模型"
                                    value={formState.imageGenModel}
                                    options={IMAGE_GEN_MODELS}
                                    onChange={(v) => updateField("imageGenModel", v)}
                                />
                                <SwitchRow
                                    icon={formState.skipConsistencyCheck ? ShieldOff : ShieldCheck}
                                    label="一致性检测"
                                    description="关闭后跳过检测，更快但可能不一致"
                                    checked={!formState.skipConsistencyCheck}
                                    onCheckedChange={(checked) => updateField("skipConsistencyCheck", !checked)}
                                />
                            </div>
                        </TabsContent>

                        {/* Video/Audio Settings Tab */}
                        <TabsContent value="video" className="space-y-4 mt-0">
                            <div className="p-4 rounded-xl bg-card/50 border space-y-4">
                                <div className="space-y-1.5">
                                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">画面比例</label>
                                    <div className="flex gap-2">
                                        {ASPECT_RATIOS.map((ratio) => {
                                            const Icon = getAspectRatioIcon(ratio.value);
                                            return (
                                                <button
                                                    key={ratio.value}
                                                    onClick={() => updateField("aspectRatio", ratio.value)}
                                                    className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border transition-all ${formState.aspectRatio === ratio.value
                                                        ? "border-primary bg-primary/10 text-primary"
                                                        : "border-transparent bg-muted/30 hover:bg-muted/50"
                                                        }`}
                                                >
                                                    <Icon className="h-4 w-4" />
                                                    <span className="text-xs font-medium">{ratio.value}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                                <CompactSelect label="视频生成模型" value={formState.videoModel} options={VIDEO_MODELS} onChange={(v) => updateField("videoModel", v)} />
                                {formState.videoModel.includes("seedance") && (
                                    <SwitchRow icon={Volume2} label="环境音效" description="由 Seedance 模型生成" checked={formState.enableModelAudio} onCheckedChange={(v) => updateField("enableModelAudio", v)} />
                                )}
                            </div>

                            <div className="p-4 rounded-xl bg-card/50 border space-y-4">
                                <CompactSelect label="语音合成模型" value={formState.ttsModel} options={TTS_MODELS} onChange={() => { }} disabled badge="创建后不可改" />
                                <ChipSelector label="旁白强度" options={NARRATION_PREFERENCES} value={formState.narrationPreference} onChange={(v) => updateField("narrationPreference", v as "auto" | "low" | "none")} />

                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">旁白音线</label>
                                        <button onClick={handleRecommendNarrator} disabled={isRecommendingNarrator} className="flex items-center gap-1 text-[10px] text-primary hover:underline disabled:opacity-50">
                                            {isRecommendingNarrator ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />} AI 智能推荐
                                        </button>
                                    </div>
                                    {narratorRecommendReason && (
                                        <div className="flex items-center gap-2 px-2 py-1.5 rounded bg-primary/5 border border-primary/20">
                                            <Sparkles className="h-3 w-3 text-primary flex-shrink-0" />
                                            <span className="text-[10px] text-primary">{narratorRecommendReason}</span>
                                        </div>
                                    )}
                                    <div className="space-y-1">
                                        <button
                                            onClick={() => updateField("narratorVoiceId", "")}
                                            className={`w-full flex items-center gap-2 p-2 rounded-lg text-left transition-all ${formState.narratorVoiceId === "" ? "bg-primary/10 border border-primary" : "bg-muted/30 hover:bg-muted/50 border border-transparent"}`}
                                        >
                                            <Sparkles className={`h-3.5 w-3.5 ${formState.narratorVoiceId === "" ? "text-primary" : "text-muted-foreground"}`} />
                                            <span className="text-xs font-medium">自动推荐</span>
                                        </button>
                                        {displayedVoices.map((voice) => (
                                            <div key={voice.id} className={`flex items-center gap-2 p-2 rounded-lg transition-all ${formState.narratorVoiceId === voice.id ? "bg-primary/10 border border-primary" : "bg-muted/30 hover:bg-muted/50 border border-transparent"}`}>
                                                <button onClick={() => updateField("narratorVoiceId", voice.id)} className="flex items-center gap-2 flex-1 text-left">
                                                    <Mic className={`h-3.5 w-3.5 ${formState.narratorVoiceId === voice.id ? "text-primary" : "text-muted-foreground"}`} />
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="text-xs font-medium">{voice.name}</span>
                                                        <span className="text-[9px] bg-muted text-muted-foreground px-1 py-0.5 rounded">{voice.gender === "male" ? "男" : "女"}</span>
                                                    </div>
                                                </button>
                                                <button onClick={() => handlePreviewVoice(voice.id)} disabled={previewingVoiceId === voice.id} className="p-1.5 rounded hover:bg-muted transition-colors">
                                                    {previewingVoiceId === voice.id ? <Loader2 className="h-3 w-3 animate-spin text-primary" /> : <Play className="h-3 w-3 text-muted-foreground" />}
                                                </button>
                                            </div>
                                        ))}
                                        {NARRATOR_VOICES.length > 4 && (
                                            <button onClick={() => setShowAllVoices(!showAllVoices)} className="w-full text-center py-1.5 text-[10px] text-muted-foreground hover:text-foreground transition-colors">
                                                {showAllVoices ? "收起" : `显示全部 ${NARRATOR_VOICES.length} 个`}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="p-4 rounded-xl bg-card/50 border">
                                <SwitchRow
                                    icon={Sparkles}
                                    label="智能导演自动生成 BGM"
                                    description="分析完成后自动生成分段 BGM"
                                    checked={formState.audioDirectorAutoGenerateBgm}
                                    onCheckedChange={(v) => updateField("audioDirectorAutoGenerateBgm", v)}
                                />
                            </div>
                        </TabsContent>

                        {/* Advanced Settings Tab */}
                        <TabsContent value="advanced" className="space-y-4 mt-0">
                            <div className="p-4 rounded-xl bg-card/50 border">
                                <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3">项目信息</h3>
                                <div className="space-y-2 text-sm">
                                    {[
                                        ["名称", project?.name || "-"],
                                        ["表现类型", getRepresentationTypeLabel(formState.representationType)],
                                        ["风格", getStylePreset(formState.representationType, formState.stylePreset)?.label || "默认"],
                                        ["画面比例", formState.aspectRatio],
                                    ].map(([label, value], i, arr) => (
                                        <div key={label} className={`flex justify-between py-1.5 ${i < arr.length - 1 ? "border-b border-border/50" : ""}`}>
                                            <span className="text-muted-foreground">{label}</span>
                                            <span className="font-medium">{value}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Series Section */}
                            <div className="p-4 rounded-xl bg-card/50 border space-y-4">
                                <div className="flex items-center gap-2 mb-3">
                                    <Layers className="h-4 w-4 text-primary" />
                                    <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">系列关联</h3>
                                </div>

                                <div className="space-y-3">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-medium text-muted-foreground">所属系列</label>
                                        <div className="relative">
                                            <select
                                                value={project?.seriesId || ""}
                                                onChange={(e) => updateSeriesLink(e.target.value || null)}
                                                disabled={isSaving}
                                                className="w-full h-10 px-3 pr-8 rounded-lg border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all appearance-none cursor-pointer"
                                            >
                                                <option value="">不关联系列（独立项目）</option>
                                                {seriesList.map((series) => (
                                                    <option key={series.id} value={series.id}>
                                                        {series.name}
                                                    </option>
                                                ))}
                                            </select>
                                            <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                                        </div>
                                    </div>

                                    {project?.seriesId && (
                                        <div className="space-y-3 pt-2">
                                            <div className="flex items-center justify-between p-3 rounded-lg bg-primary/5 border border-primary/20">
                                                <div>
                                                    <p className="text-sm font-medium">已关联：{seriesList.find(s => s.id === project.seriesId)?.name}</p>
                                                    <p className="text-xs text-muted-foreground mt-0.5">
                                                        剧集 #{project.episodeNumber || 1}
                                                    </p>
                                                </div>
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={syncSeries}
                                                    disabled={isSyncing}
                                                    className="gap-1.5"
                                                >
                                                    {isSyncing ? (
                                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                    ) : (
                                                        <RefreshCw className="h-3.5 w-3.5" />
                                                    )}
                                                    同步系列
                                                </Button>
                                            </div>
                                            <p className="text-[10px] text-muted-foreground">
                                                同步会从系列导入角色模板和基线设置（仅填充空字段）
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Unbound Assets Section - only show if project is in a series */}
                            {project?.seriesId && (
                                <UnboundAssetsSection projectId={projectId} seriesId={project.seriesId} />
                            )}

                            {/* Linked Assets Section - sync operations */}
                            {project?.seriesId && (
                                <LinkedAssetsSection project={project} onRefresh={refreshProject} />
                            )}

                            <div className="p-4 rounded-xl bg-red-50/50 dark:bg-red-900/10 border border-red-200 dark:border-red-900">
                                <div className="flex items-center gap-2 mb-3">
                                    <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />
                                    <h3 className="text-xs font-medium text-red-600 dark:text-red-400 uppercase tracking-wide">危险区域</h3>
                                </div>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-sm font-medium text-red-800 dark:text-red-300">清空所有生成数据</p>
                                        <p className="text-xs text-red-600/80 dark:text-red-400/80 mt-0.5">删除分镜、角色、音效和视频，重置为初始状态</p>
                                    </div>
                                    <Button variant="destructive" size="sm" onClick={() => setIsResetDialogOpen(true)}>清空</Button>
                                </div>
                            </div>
                        </TabsContent>
                    </Tabs>
                </div>
            </main>

            {/* Sticky Save Bar */}
            <div className="sticky bottom-0 border-t bg-background/95 backdrop-blur-sm">
                <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        {hasChanges && (
                            <>
                                <span className="flex items-center gap-1.5 text-xs text-amber-600">
                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                                    有未保存的更改
                                </span>
                                <button onClick={discard} className="text-xs text-muted-foreground hover:text-foreground ml-2">放弃</button>
                            </>
                        )}
                    </div>
                    <Button onClick={save} disabled={isSaving || !hasChanges} size="sm" className="min-w-[100px]">
                        {isSaving ? <><Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />保存中</> : <><Save className="mr-1.5 h-3.5 w-3.5" />保存</>}
                    </Button>
                </div>
            </div>

            <ConfirmDialog
                open={isResetDialogOpen}
                onClose={() => setIsResetDialogOpen(false)}
                onConfirm={handleResetProject}
                title="确认清空项目？"
                message="此操作将永久删除该项目的所有分镜、生成图片、音效和视频数据。此操作无法撤销。"
                confirmText="确认清空"
                cancelText="取消"
                variant="destructive"
                isLoading={isResetting}
            />
        </div>
    );
}
