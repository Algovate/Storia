"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { Button, useToast, Card, CardHeader, CardTitle, CardDescription, CardContent, ConfirmDialog } from "@/components/ui";
import { ProjectHeader } from "@/components/project";
import { Loader2, Save, Settings, Palette, Video, Info, Monitor, Smartphone, Square, RotateCcw, Sparkles, Zap, Volume2, Mic, Play, ShieldCheck, ShieldOff } from "lucide-react";
import { ASPECT_RATIOS } from "@/lib/constants";
import { REPRESENTATION_TYPES, STYLE_PRESET_CATALOG, getRepresentationTypeLabel, getStylePreset, type RepresentationType } from "@/lib/styleProfiles";
import { ProjectStatus } from "@prisma/client";
import type { Project, VoiceConfig } from "@/types/project";
import { VOLCENGINE_VOICES } from "@/lib/ttsAdapters/volcengineVoices";

interface SettingsPageProps {
    params: Promise<{ id: string }>;
}

const VIDEO_MODELS = [
    {
        value: "local-ffmpeg",
        label: "动效视频",
        badge: "本地",
        description: "快速生成，基于镜头设置，无需消耗点数",
        icon: Zap,
    },
    {
        value: "volcengine-seedance",
        label: "AI视频 1.5 Pro",
        badge: "推荐",
        description: "最高品质，支持首尾帧约束和音画同生",
        icon: Sparkles,
    },
    {
        value: "volcengine-seedance-pro-fast",
        label: "AI视频 1.0 Fast",
        badge: "快速",
        description: "快速生成，不支持首尾帧约束",
        icon: Zap,
    },
    {
        value: "sora2",
        label: "OpenAI Sora 2",
        badge: "新增",
        description: "OpenAI Sora 2，支持图生视频",
        icon: Sparkles,
    },
];

const TTS_MODELS = [
    {
        value: "volcengine",
        label: "火山引擎",
        badge: "推荐",
        description: "豆包语音大模型，325种音色，自然情感演绎",
        icon: Sparkles,
    },
    {
        value: "gemini",
        label: "Gemini",
        badge: "备选",
        description: "Google Gemini TTS，支持多语言",
        icon: Zap,
    },
];

const IMAGE_GEN_MODELS = [
    {
        value: "gemini",
        label: "Gemini 3 Pro Image",
        badge: "推荐",
        description: "Google Gemini，多模态理解，高一致性",
        icon: Sparkles,
    },
    {
        value: "doubao",
        label: "豆包·即梦",
        badge: "火山引擎",
        description: "Doubao Seedream 4.5，风格化能力强",
        icon: Zap,
    },
];

const NARRATION_PREFERENCES: Array<{
    value: "auto" | "low" | "none";
    label: string;
    description: string;
}> = [
        {
            value: "auto",
            label: "自动",
            description: "按剧情需要平衡旁白与对话",
        },
        {
            value: "low",
            label: "少旁白",
            description: "尽量用对话推进，旁白不超过 20%",
        },
        {
            value: "none",
            label: "无旁白",
            description: "不生成旁白，仅输出对话",
        },
    ];



// Get narrator voices from Volcengine voice list (narrator + suitable mature voices)
const NARRATOR_VOICES = VOLCENGINE_VOICES.filter(v =>
    v.category === "narrator" ||
    // Include deep/mature voices suitable for narration
    v.id === "vc_shenyeboke_emo" ||      // 深夜播客 - great for narration
    v.id === "vc_yuanboxiaoshu" ||       // 渊博小叔 - mature and knowledgeable
    v.id === "vc_zhixingnvsheng"         // 知性女声 - intellectual female
);

export default function SettingsPage({ params }: SettingsPageProps) {
    const { id: projectId } = use(params);
    const router = useRouter();
    const toast = useToast();

    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [project, setProject] = useState<Project | null>(null);
    const [hasChanges, setHasChanges] = useState(false);

    // Reset Dialog State
    const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
    const [isResetting, setIsResetting] = useState(false);

    // Form state
    const [aspectRatio, setAspectRatio] = useState<string>("16:9");
    const [videoModel, setVideoModel] = useState<string>("volcengine-seedance");
    const [ttsModel, setTtsModel] = useState<string>("volcengine");
    const [representationType, setRepresentationType] = useState<RepresentationType>("comic");
    const [stylePreset, setStylePreset] = useState<string | null>(null);
    const [styleDetail, setStyleDetail] = useState<string>("");
    const [imageGenModel, setImageGenModel] = useState<string>("gemini");
    const [globalNegativePrompt, setGlobalNegativePrompt] = useState<string>("");
    const [narratorVoiceId, setNarratorVoiceId] = useState<string>(""); // Empty means auto-recommend
    const [isRecommendingNarrator, setIsRecommendingNarrator] = useState(false);
    const [narratorRecommendReason, setNarratorRecommendReason] = useState<string>("");
    const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(null);
    const [enableModelAudio, setEnableModelAudio] = useState(true);
    const [narrationPreference, setNarrationPreference] = useState<"auto" | "low" | "none">("auto");
    const [skipConsistencyCheck, setSkipConsistencyCheck] = useState(true);

    // Track original values for change detection
    const [originalValues, setOriginalValues] = useState<{
        aspectRatio: string;
        videoModel: string;
        ttsModel: string;
        representationType: RepresentationType;
        stylePreset: string | null;
        styleDetail: string;
        globalNegativePrompt: string;
        narratorVoiceId: string;
        enableModelAudio: boolean;
        narrationPreference: "auto" | "low" | "none";
        imageGenModel: string;
        skipConsistencyCheck: boolean;
    }>({
        aspectRatio: "16:9",
        videoModel: "volcengine-seedance",
        ttsModel: "volcengine",
        representationType: "comic",
        stylePreset: null,
        styleDetail: "",
        globalNegativePrompt: "",
        narratorVoiceId: "",
        enableModelAudio: true,
        narrationPreference: "auto",
        imageGenModel: "gemini",
        skipConsistencyCheck: true,
    });

    // Fetch project
    useEffect(() => {
        async function fetchProject() {
            try {
                const res = await fetch(`/api/projects/${projectId}`);
                if (!res.ok) throw new Error("Failed to fetch project");
                const data = await res.json();
                setProject(data);
                const extractedNarratorVoiceId = data.narratorVoiceConfig?.voiceId || "";

                const enableModelAudioVal = data.videoGenerationConfig?.enableModelAudio ?? true;

                const narrationPreferenceVal = (data.narrationPreference === "auto" ||
                    data.narrationPreference === "low" ||
                    data.narrationPreference === "none")
                    ? data.narrationPreference as "auto" | "low" | "none"
                    : "auto";
                const values = {
                    aspectRatio: data.aspectRatio || "16:9",
                    videoModel: data.videoModel || "volcengine-seedance",
                    ttsModel: data.ttsModel || "volcengine",
                    representationType: data.representationType || "comic",
                    stylePreset: data.stylePreset || null,
                    styleDetail: data.styleDetail || "",
                    globalNegativePrompt: data.globalNegativePrompt || "",
                    narratorVoiceId: extractedNarratorVoiceId,
                    enableModelAudio: enableModelAudioVal,
                    narrationPreference: narrationPreferenceVal,
                    imageGenModel: data.imageGenModel || "gemini",
                    skipConsistencyCheck: data.skipConsistencyCheck ?? true,
                };
                setAspectRatio(values.aspectRatio);
                setVideoModel(values.videoModel);
                setTtsModel(values.ttsModel);
                setRepresentationType(values.representationType);
                setStylePreset(values.stylePreset);
                setStyleDetail(values.styleDetail);
                setGlobalNegativePrompt(values.globalNegativePrompt);
                setNarratorVoiceId(values.narratorVoiceId);
                setEnableModelAudio(values.enableModelAudio);
                setNarrationPreference(values.narrationPreference);
                setImageGenModel(values.imageGenModel);
                setSkipConsistencyCheck(values.skipConsistencyCheck);

                setOriginalValues(values);
            } catch {
                toast.error("加载项目设置失败");
            } finally {
                setIsLoading(false);
            }
        }
        fetchProject();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [projectId]);

    // Track changes
    useEffect(() => {
        const changed =
            aspectRatio !== originalValues.aspectRatio ||
            videoModel !== originalValues.videoModel ||
            ttsModel !== originalValues.ttsModel ||
            representationType !== originalValues.representationType ||
            stylePreset !== originalValues.stylePreset ||
            styleDetail !== originalValues.styleDetail ||
            globalNegativePrompt !== originalValues.globalNegativePrompt ||
            narratorVoiceId !== originalValues.narratorVoiceId ||
            enableModelAudio !== originalValues.enableModelAudio ||
            narrationPreference !== originalValues.narrationPreference ||
            imageGenModel !== originalValues.imageGenModel ||
            skipConsistencyCheck !== originalValues.skipConsistencyCheck;
        setHasChanges(changed);
    }, [aspectRatio, videoModel, ttsModel, representationType, stylePreset, styleDetail, globalNegativePrompt, narratorVoiceId, enableModelAudio, narrationPreference, imageGenModel, skipConsistencyCheck, originalValues]);

    async function handleSave() {
        setIsSaving(true);
        try {
            // Build narratorVoiceConfig object if a voice is selected
            const narratorVoiceConfig: VoiceConfig | null = narratorVoiceId
                ? {
                    voiceId: narratorVoiceId,
                    timbre: "thick",
                    speed: "normal",
                    emotionVariation: false,
                    // Preserve speech habits if editing the same voice config in future? 
                    // For now, simpler is better.
                }
                : null;

            const res = await fetch(`/api/projects/${projectId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    aspectRatio,
                    videoModel,
                    ttsModel,
                    representationType,
                    stylePreset,
                    styleDetail,
                    imageGenModel,
                    globalNegativePrompt,
                    narratorVoiceConfig,
                    narrationPreference,
                    videoGenerationConfig: { enableModelAudio },
                    skipConsistencyCheck,
                }),
            });
            if (!res.ok) throw new Error("Failed to save settings");
            const updated = await res.json();
            setProject(updated);
            setOriginalValues({
                aspectRatio,
                videoModel,
                ttsModel,
                representationType,
                stylePreset,
                styleDetail,
                globalNegativePrompt,
                narratorVoiceId,
                enableModelAudio,
                narrationPreference,
                imageGenModel,
                skipConsistencyCheck,
            });
            setHasChanges(false);
            toast.success("设置已保存");
        } catch {
            toast.error("保存设置失败");
        } finally {
            setIsSaving(false);
        }
    }

    async function handleResetProject() {
        setIsResetting(true);
        try {
            const res = await fetch(`/api/projects/${projectId}/reset`, {
                method: "POST",
            });
            if (!res.ok) throw new Error("Failed to reset project");

            toast.success("项目已清空");
            setIsResetDialogOpen(false);

            // Refresh and optionally redirect or reload data
            router.refresh();
            // Fetch fresh data to update UI immediately without full reload if possible, 
            // but refreshing the page is safer to clear all states
            window.location.reload();
        } catch {
            toast.error("清空项目失败");
        } finally {
            setIsResetting(false);
        }
    }

    function handleDiscardChanges() {
        setAspectRatio(originalValues.aspectRatio);
        setVideoModel(originalValues.videoModel);
        setTtsModel(originalValues.ttsModel);
        setRepresentationType(originalValues.representationType);
        setStylePreset(originalValues.stylePreset);
        setStyleDetail(originalValues.styleDetail);
        setGlobalNegativePrompt(originalValues.globalNegativePrompt);
        setNarratorVoiceId(originalValues.narratorVoiceId);
        setEnableModelAudio(originalValues.enableModelAudio);
        setNarrationPreference(originalValues.narrationPreference);
        setImageGenModel(originalValues.imageGenModel);
        setSkipConsistencyCheck(originalValues.skipConsistencyCheck);
    }

    function getAspectRatioIcon(ratio: string) {
        if (ratio === "16:9") return Monitor;
        if (ratio === "9:16") return Smartphone;
        return Square;
    }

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
                {/* Header Section */}
                <div className="bg-gradient-to-r from-primary/5 via-primary/3 to-transparent border-b">
                    <div className="max-w-6xl mx-auto px-6 py-8">
                        <div className="flex items-center gap-3">
                            <div className="p-2.5 rounded-xl bg-primary/10">
                                <Settings className="h-6 w-6 text-primary" />
                            </div>
                            <div>
                                <h1 className="text-2xl font-bold">项目设置</h1>
                                <p className="text-muted-foreground text-sm">配置 {project?.name || "项目"} 的全局参数</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Main Content - Two Column Layout */}
                <div className="max-w-6xl mx-auto px-6 py-8">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                        {/* Left Column - Editable Settings */}
                        <div className="lg:col-span-2 space-y-6">
                            {/* Image Settings Card */}
                            <Card className="border-0 shadow-sm bg-card/50 backdrop-blur-sm">
                                <CardHeader className="pb-4">
                                    <div className="flex items-center gap-2">
                                        <Palette className="h-5 w-5 text-primary" />
                                        <CardTitle className="text-lg">画面设置</CardTitle>
                                    </div>
                                    <CardDescription>配置画面风格与生成参数</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-6">
                                    <div className="space-y-3">
                                        <label className="text-sm font-medium flex items-center gap-2">
                                            表现类型
                                            <span className="text-xs text-muted-foreground font-normal">(必选)</span>
                                        </label>
                                        <div className="flex flex-wrap gap-2">
                                            {REPRESENTATION_TYPES.map((type) => (
                                                <button
                                                    key={type.value}
                                                    onClick={() => {
                                                        setRepresentationType(type.value);
                                                        setStylePreset(null);
                                                    }}
                                                    className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${representationType === type.value
                                                        ? "bg-primary text-primary-foreground shadow-sm"
                                                        : "bg-muted/50 hover:bg-muted text-foreground"
                                                        }`}
                                                >
                                                    {type.label}
                                                </button>
                                            ))}
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            表现类型决定画面范式（真人/漫画/动画等），为所有分镜提供基底风格。
                                        </p>
                                    </div>

                                    <div className="space-y-3">
                                        <label className="text-sm font-medium flex items-center gap-2">
                                            类型内风格
                                            <span className="text-xs text-muted-foreground font-normal">(可选)</span>
                                        </label>
                                        <div className="flex flex-wrap gap-2">
                                            {STYLE_PRESET_CATALOG[representationType].map((preset) => (
                                                <button
                                                    key={preset.id}
                                                    onClick={() => setStylePreset(preset.id)}
                                                    className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${stylePreset === preset.id
                                                        ? "bg-primary text-primary-foreground shadow-sm"
                                                        : "bg-muted/50 hover:bg-muted text-foreground"
                                                        }`}
                                                >
                                                    {preset.label}
                                                </button>
                                            ))}
                                            <button
                                                onClick={() => setStylePreset(null)}
                                                className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${stylePreset === null
                                                    ? "bg-primary text-primary-foreground shadow-sm"
                                                    : "bg-muted/50 hover:bg-muted text-foreground"
                                                    }`}
                                            >
                                                默认
                                            </button>
                                        </div>
                                    </div>

                                    <div className="space-y-3">
                                        <label className="text-sm font-medium flex items-center gap-2">
                                            细化描述
                                            <span className="text-xs text-muted-foreground font-normal">(可选)</span>
                                        </label>
                                        <input
                                            type="text"
                                            placeholder="输入更细致的风格描述，例如：noir lighting, gritty texture..."
                                            value={styleDetail}
                                            onChange={(e) => setStyleDetail(e.target.value)}
                                            className="w-full h-11 px-4 rounded-lg border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            细化描述会叠加到表现类型与类型内风格之上。
                                        </p>
                                    </div>

                                    {/* Negative Prompt */}
                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between">
                                            <label className="text-sm font-medium">负向提示词</label>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                className="text-xs h-7 text-muted-foreground hover:text-foreground"
                                                onClick={() => setGlobalNegativePrompt("text, speech bubbles, watermark, blurry, low quality, distorted, ugly, extra limbs, bad anatomy")}
                                            >
                                                填入推荐配置
                                            </Button>
                                        </div>
                                        <textarea
                                            placeholder="例如：text, speech bubbles, watermark, blurry..."
                                            value={globalNegativePrompt}
                                            onChange={(e) => setGlobalNegativePrompt(e.target.value)}
                                            className="w-full min-h-[100px] p-4 rounded-lg border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-y"
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            这些元素将被强制从生成结果中排除
                                        </p>
                                    </div>

                                    {/* Image Generation Model */}
                                    <div className="space-y-3 pt-4 border-t border-border/50">
                                        <label className="text-sm font-medium">图像生成模型</label>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            {IMAGE_GEN_MODELS.map((model) => {
                                                const Icon = model.icon;
                                                return (
                                                    <button
                                                        key={model.value}
                                                        onClick={() => setImageGenModel(model.value)}
                                                        className={`flex items-start gap-4 p-4 rounded-xl border-2 text-left transition-all ${imageGenModel === model.value
                                                            ? "border-primary bg-primary/5"
                                                            : "border-transparent bg-muted/30 hover:bg-muted/50"
                                                            }`}
                                                    >
                                                        <div className={`p-2 rounded-lg ${imageGenModel === model.value ? "bg-primary/20" : "bg-muted"}`}>
                                                            <Icon className={`h-5 w-5 ${imageGenModel === model.value ? "text-primary" : "text-muted-foreground"}`} />
                                                        </div>
                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-medium text-sm">{model.label}</span>
                                                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${imageGenModel === model.value
                                                                    ? "bg-primary/20 text-primary"
                                                                    : "bg-muted text-muted-foreground"
                                                                    }`}>
                                                                    {model.badge}
                                                                </span>
                                                            </div>
                                                            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                                                                {model.description}
                                                            </p>
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            选择用于生成分镜图像的 AI 模型。豆包·即梦需要火山引擎 API Key。
                                        </p>
                                    </div>

                                    {/* Consistency Check */}
                                    <div className="space-y-3 pt-4 border-t border-border/50">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                {skipConsistencyCheck ? (
                                                    <ShieldOff className="h-4 w-4 text-muted-foreground" />
                                                ) : (
                                                    <ShieldCheck className="h-4 w-4 text-primary" />
                                                )}
                                                <label className="text-sm font-medium">一致性检测</label>
                                            </div>
                                            <button
                                                onClick={() => setSkipConsistencyCheck(!skipConsistencyCheck)}
                                                className={`w-11 h-6 rounded-full transition-colors relative ${skipConsistencyCheck ? "bg-muted" : "bg-primary"}`}
                                                aria-pressed={!skipConsistencyCheck}
                                            >
                                                <span
                                                    className={`absolute top-1 left-1 bg-white w-4 h-4 rounded-full transition-transform ${skipConsistencyCheck ? "translate-x-0" : "translate-x-5"}`}
                                                />
                                            </button>
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            关闭后将跳过一致性检测，生成更快但可能出现角色风格不一致的问题。
                                        </p>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Video Settings Card */}
                            <Card className="border-0 shadow-sm bg-card/50 backdrop-blur-sm">
                                <CardHeader className="pb-4">
                                    <div className="flex items-center gap-2">
                                        <Video className="h-5 w-5 text-primary" />
                                        <CardTitle className="text-lg">视频设置</CardTitle>
                                    </div>
                                    <CardDescription>配置视频生成的默认参数</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-6">
                                    {/* Aspect Ratio */}
                                    <div className="space-y-3">
                                        <label className="text-sm font-medium">画面比例</label>
                                        <div className="grid grid-cols-3 gap-3">
                                            {ASPECT_RATIOS.map((ratio) => {
                                                const Icon = getAspectRatioIcon(ratio.value);
                                                return (
                                                    <button
                                                        key={ratio.value}
                                                        onClick={() => setAspectRatio(ratio.value)}
                                                        className={`flex flex-col items-center gap-2 p-4 rounded-lg border-2 transition-all ${aspectRatio === ratio.value
                                                            ? "border-primary bg-primary/5"
                                                            : "border-transparent bg-muted/30 hover:bg-muted/50"
                                                            }`}
                                                    >
                                                        <Icon className={`h-6 w-6 ${aspectRatio === ratio.value ? "text-primary" : "text-muted-foreground"}`} />
                                                        <span className="text-sm font-medium">{ratio.value}</span>
                                                        <span className="text-xs text-muted-foreground">{ratio.label}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* Video Model */}
                                    <div className="space-y-3">
                                        <label className="text-sm font-medium">视频生成模型</label>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            {VIDEO_MODELS.map((model) => {
                                                const Icon = model.icon;
                                                return (
                                                    <button
                                                        key={model.value}
                                                        onClick={() => setVideoModel(model.value)}
                                                        className={`flex items-start gap-4 p-4 rounded-xl border-2 text-left transition-all ${videoModel === model.value
                                                            ? "border-primary bg-primary/5"
                                                            : "border-transparent bg-muted/30 hover:bg-muted/50"
                                                            }`}
                                                    >
                                                        <div className={`p-2 rounded-lg ${videoModel === model.value ? "bg-primary/20" : "bg-muted"}`}>
                                                            <Icon className={`h-5 w-5 ${videoModel === model.value ? "text-primary" : "text-muted-foreground"}`} />
                                                        </div>
                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-medium text-sm">{model.label}</span>
                                                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${videoModel === model.value
                                                                    ? "bg-primary/20 text-primary"
                                                                    : "bg-muted text-muted-foreground"
                                                                    }`}>
                                                                    {model.badge}
                                                                </span>
                                                            </div>
                                                            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                                                                {model.description}
                                                            </p>
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* Model Audio Setting */}
                                    {videoModel.includes("seedance") && (
                                        <div className="space-y-3 pt-4 border-t border-border/50">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <Volume2 className="h-4 w-4 text-primary" />
                                                    <label className="text-sm font-medium">默认开启环境音效</label>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <button
                                                        onClick={() => setEnableModelAudio(!enableModelAudio)}
                                                        className={`w-11 h-6 rounded-full transition-colors relative ${enableModelAudio ? 'bg-primary' : 'bg-muted'}`}
                                                    >
                                                        <span className={`absolute top-1 left-1 bg-white w-4 h-4 rounded-full transition-transform ${enableModelAudio ? 'translate-x-5' : 'translate-x-0'}`} />
                                                    </button>
                                                </div>
                                            </div>
                                            <p className="text-xs text-muted-foreground">
                                                启用后，该项目下所有新生成的视频将默认包含由 Seedance 模型生成的环境音效。
                                            </p>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            {/* Audio Settings Card */}
                            <Card className="border-0 shadow-sm bg-card/50 backdrop-blur-sm">
                                <CardHeader className="pb-4">
                                    <div className="flex items-center gap-2">
                                        <Volume2 className="h-5 w-5 text-primary" />
                                        <CardTitle className="text-lg">语音设置</CardTitle>
                                    </div>
                                    <CardDescription>配置语音合成引擎</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-6">
                                    {/* TTS Model (Read-only) */}
                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between">
                                            <label className="text-sm font-medium">语音合成模型</label>
                                            <span className="text-[10px] bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                                                创建后不可更改
                                            </span>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            {TTS_MODELS.map((model) => {
                                                const Icon = model.icon;
                                                const isSelected = ttsModel === model.value;
                                                return (
                                                    <div
                                                        key={model.value}
                                                        className={`flex items-start gap-4 p-4 rounded-xl border-2 text-left transition-all ${isSelected
                                                            ? "border-primary bg-primary/5"
                                                            : "border-transparent bg-muted/10 opacity-50"
                                                            }`}
                                                    >
                                                        <div className={`p-2 rounded-lg ${isSelected ? "bg-primary/20" : "bg-muted"}`}>
                                                            <Icon className={`h-5 w-5 ${isSelected ? "text-primary" : "text-muted-foreground"}`} />
                                                        </div>
                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-medium text-sm">{model.label}</span>
                                                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${isSelected
                                                                    ? "bg-primary/20 text-primary"
                                                                    : "bg-muted text-muted-foreground"
                                                                    }`}>
                                                                    {model.badge}
                                                                </span>
                                                            </div>
                                                            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                                                                {model.description}
                                                            </p>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* Narration Preference */}
                                    <div className="space-y-3 pt-4 border-t border-border/50">
                                        <div className="flex items-center gap-2">
                                            <Mic className="h-4 w-4 text-primary" />
                                            <label className="text-sm font-medium">旁白强度</label>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                            {NARRATION_PREFERENCES.map((option) => (
                                                <button
                                                    key={option.value}
                                                    onClick={() => setNarrationPreference(option.value)}
                                                    className={`flex flex-col items-start gap-1 p-3 rounded-lg border-2 text-left transition-all ${narrationPreference === option.value
                                                        ? "border-primary bg-primary/5"
                                                        : "border-transparent bg-muted/30 hover:bg-muted/50"
                                                        }`}
                                                >
                                                    <span className="text-sm font-medium">{option.label}</span>
                                                    <span className="text-xs text-muted-foreground">{option.description}</span>
                                                </button>
                                            ))}
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            仅影响新生成分镜的旁白比例，已生成的分镜不会自动修改。
                                        </p>
                                    </div>

                                    {/* Narrator Voice Selector */}
                                    <div className="space-y-3 pt-4 border-t border-border/50">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <Mic className="h-4 w-4 text-primary" />
                                                <label className="text-sm font-medium">旁白音线</label>
                                            </div>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                className="text-xs h-7 gap-1"
                                                onClick={async () => {
                                                    setIsRecommendingNarrator(true);
                                                    setNarratorRecommendReason("");
                                                    try {
                                                        const res = await fetch("/api/voice/narrator-recommend", {
                                                            method: "POST",
                                                            headers: { "Content-Type": "application/json" },
                                                            body: JSON.stringify({
                                                                representationType,
                                                                stylePreset,
                                                                styleDetail,
                                                                description: project?.description || "",
                                                            }),
                                                        });
                                                        if (res.ok) {
                                                            const data = await res.json();
                                                            if (data.recommendations?.[0]) {
                                                                const top = data.recommendations[0];
                                                                setNarratorVoiceId(top.voiceId);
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
                                                }}
                                                disabled={isRecommendingNarrator}
                                            >
                                                {isRecommendingNarrator ? (
                                                    <>
                                                        <Loader2 className="h-3 w-3 animate-spin" />
                                                        分析中...
                                                    </>
                                                ) : (
                                                    <>
                                                        <Sparkles className="h-3 w-3" />
                                                        AI智能推荐
                                                    </>
                                                )}
                                            </Button>
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            选择旁白音色，或点击&quot;AI智能推荐&quot;根据项目风格自动选择。
                                        </p>
                                        {narratorRecommendReason && (
                                            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary/5 border border-primary/20">
                                                <Sparkles className="h-3.5 w-3.5 text-primary flex-shrink-0" />
                                                <span className="text-xs text-primary">{narratorRecommendReason}</span>
                                            </div>
                                        )}
                                        <div className="grid grid-cols-1 gap-2">
                                            {/* Auto-recommend option */}
                                            <button
                                                onClick={() => setNarratorVoiceId("")}
                                                className={`flex items-center gap-3 p-3 rounded-lg border-2 text-left transition-all ${narratorVoiceId === ""
                                                    ? "border-primary bg-primary/5"
                                                    : "border-transparent bg-muted/30 hover:bg-muted/50"
                                                    }`}
                                            >
                                                <div className={`p-1.5 rounded-lg ${narratorVoiceId === "" ? "bg-primary/20" : "bg-muted"}`}>
                                                    <Sparkles className={`h-4 w-4 ${narratorVoiceId === "" ? "text-primary" : "text-muted-foreground"}`} />
                                                </div>
                                                <div className="flex-1">
                                                    <span className="font-medium text-sm">自动推荐</span>
                                                    <p className="text-xs text-muted-foreground">根据项目风格智能选择</p>
                                                </div>
                                            </button>

                                            {/* Narrator voice options */}
                                            {NARRATOR_VOICES.map((voice) => (
                                                <div
                                                    key={voice.id}
                                                    className={`flex items-center gap-3 p-3 rounded-lg border-2 transition-all ${narratorVoiceId === voice.id
                                                        ? "border-primary bg-primary/5"
                                                        : "border-transparent bg-muted/30 hover:bg-muted/50"
                                                        }`}
                                                >
                                                    <button
                                                        onClick={() => setNarratorVoiceId(voice.id)}
                                                        className="flex items-center gap-3 flex-1 text-left"
                                                    >
                                                        <div className={`p-1.5 rounded-lg ${narratorVoiceId === voice.id ? "bg-primary/20" : "bg-muted"}`}>
                                                            <Mic className={`h-4 w-4 ${narratorVoiceId === voice.id ? "text-primary" : "text-muted-foreground"}`} />
                                                        </div>
                                                        <div className="flex-1">
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-medium text-sm">{voice.name}</span>
                                                                <span className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded">
                                                                    {voice.gender === "male" ? "男声" : "女声"}
                                                                </span>
                                                                {voice.category !== "narrator" && (
                                                                    <span className="text-[10px] bg-amber-500/20 text-amber-600 px-1.5 py-0.5 rounded">
                                                                        扩展
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p className="text-xs text-muted-foreground">{voice.description}</p>
                                                        </div>
                                                    </button>
                                                    <button
                                                        onClick={async (e) => {
                                                            e.stopPropagation();
                                                            setPreviewingVoiceId(voice.id);
                                                            try {
                                                                const res = await fetch("/api/voice/preview", {
                                                                    method: "POST",
                                                                    headers: { "Content-Type": "application/json" },
                                                                    body: JSON.stringify({
                                                                        voiceId: voice.id,
                                                                        ttsEngine: "volcengine",
                                                                        text: "你好，这是旁白试听效果。让我为你讲述这个故事。"
                                                                    }),
                                                                });
                                                                if (res.ok) {
                                                                    const data = await res.json();
                                                                    // Use correct MIME type for mp3
                                                                    const mimeType = data.format === "mp3" ? "mpeg" : data.format;
                                                                    const audio = new Audio(`data:audio/${mimeType};base64,${data.audio}`);
                                                                    audio.play();
                                                                } else {
                                                                    toast.error("试听失败");
                                                                }
                                                            } catch {
                                                                toast.error("试听失败");
                                                            } finally {
                                                                setPreviewingVoiceId(null);
                                                            }
                                                        }}
                                                        disabled={previewingVoiceId === voice.id}
                                                        className="p-2 rounded-lg hover:bg-muted transition-colors"
                                                        title="试听"
                                                    >
                                                        {previewingVoiceId === voice.id ? (
                                                            <Loader2 className="h-4 w-4 animate-spin text-primary" />
                                                        ) : (
                                                            <Play className="h-4 w-4 text-muted-foreground" />
                                                        )}
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Danger Zone */}
                            <Card className="border-red-200 dark:border-red-900 shadow-sm bg-red-50/50 dark:bg-red-900/10 backdrop-blur-sm">
                                <CardHeader className="pb-4">
                                    <div className="flex items-center gap-2">
                                        <RotateCcw className="h-5 w-5 text-red-600 dark:text-red-400" />
                                        <CardTitle className="text-lg text-red-600 dark:text-red-400">危险区域</CardTitle>
                                    </div>
                                    <CardDescription>执行不可逆的操作</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="flex items-center justify-between p-4 bg-background/50 rounded-lg border border-red-200/50 dark:border-red-800/50">
                                        <div>
                                            <h4 className="text-sm font-medium text-red-800 dark:text-red-300">清空所有生成数据</h4>
                                            <p className="text-xs text-red-600/80 dark:text-red-400/80 mt-1 max-w-sm">
                                                这将删除该项目的所有分镜、角色、音效和视频，并将项目状态重置为初始状态。仅保留项目基本信息和故事内容。
                                            </p>
                                        </div>
                                        <Button
                                            variant="destructive"
                                            size="sm"
                                            onClick={() => setIsResetDialogOpen(true)}
                                            className="ml-4 shrink-0"
                                        >
                                            清空项目
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        {/* Right Column - Project Info Sidebar */}
                        <div className="space-y-6">
                            {/* Project Info Card */}
                            <Card className="border-0 shadow-sm bg-card/50 backdrop-blur-sm">
                                <CardHeader className="pb-4">
                                    <div className="flex items-center gap-2">
                                        <Info className="h-5 w-5 text-primary" />
                                        <CardTitle className="text-lg">项目信息</CardTitle>
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="space-y-3">
                                        <div className="flex justify-between items-center py-2 border-b border-border/50">
                                            <span className="text-sm text-muted-foreground">项目名称</span>
                                            <span className="text-sm font-medium">{project?.name || "-"}</span>
                                        </div>
                                        <div className="flex justify-between items-center py-2 border-b border-border/50">
                                            <span className="text-sm text-muted-foreground">表现类型</span>
                                            <span className="text-sm font-medium">
                                                {project?.representationType ? getRepresentationTypeLabel(project.representationType) : "-"}
                                            </span>
                                        </div>
                                        <div className="flex justify-between items-center py-2 border-b border-border/50">
                                            <span className="text-sm text-muted-foreground">类型内风格</span>
                                            <span className="text-sm font-medium">
                                                {project?.representationType
                                                    ? (getStylePreset(project.representationType, project.stylePreset)?.label || "默认")
                                                    : "-"}
                                            </span>
                                        </div>
                                        <div className="flex justify-between items-center py-2">
                                            <span className="text-sm text-muted-foreground">项目状态</span>
                                            <span className={`text-sm font-medium px-2 py-0.5 rounded-full ${project?.status === ProjectStatus.INIT ? "bg-yellow-500/10 text-yellow-600" :
                                                project?.status === ProjectStatus.DONE ? "bg-green-500/10 text-green-600" :
                                                    "bg-blue-500/10 text-blue-600"
                                                }`}>
                                                {project?.status || "-"}
                                            </span>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Quick Actions Card */}
                            <Card className="border-0 shadow-sm bg-card/50 backdrop-blur-sm">
                                <CardHeader className="pb-4">
                                    <CardTitle className="text-lg">快捷操作</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-2">
                                    <Button
                                        variant="outline"
                                        className="w-full justify-start gap-2"
                                        onClick={handleDiscardChanges}
                                        disabled={!hasChanges}
                                    >
                                        <RotateCcw className="h-4 w-4" />
                                        重置更改
                                    </Button>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </div>
            </main>

            {/* Sticky Save Bar */}
            <div className="sticky bottom-0 border-t bg-background/95 backdrop-blur-sm">
                <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        {hasChanges && (
                            <span className="flex items-center gap-2 text-sm text-amber-600">
                                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                                有未保存的更改
                            </span>
                        )}
                    </div>
                    <Button
                        onClick={handleSave}
                        disabled={isSaving || !hasChanges}
                        size="lg"
                        className="min-w-[140px]"
                    >
                        {isSaving ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                保存中...
                            </>
                        ) : (
                            <>
                                <Save className="mr-2 h-4 w-4" />
                                保存设置
                            </>
                        )}
                    </Button>
                </div>
            </div>

            <ConfirmDialog
                open={isResetDialogOpen}
                onClose={() => setIsResetDialogOpen(false)}
                onConfirm={handleResetProject}
                title="确认清空项目？"
                message="此操作将永久删除该项目的所有分镜、生成图片、音效和视频数据。项目状态将重置为初始状态。此操作无法撤销。"
                confirmText="确认清空"
                cancelText="取消"
                variant="destructive"
                isLoading={isResetting}
            />
        </div>
    );
}
