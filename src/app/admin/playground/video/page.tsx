"use client";

import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import {
    Loader2, Video, Upload, AlertCircle, X, Music, Clock, Monitor,
    Info, CheckCircle2, Download, Sparkles, Image as ImageIcon, Film,
    Settings, Play, Pause, RotateCcw, Save, Zap, Layers, FileVideo, Code
} from "lucide-react";
import Image from "next/image";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChipSelector } from "@/components/ui/ChipSelector";
import { PlaygroundLayout } from "@/components/admin/playground/PlaygroundLayout";
import { usePlaygroundModels } from "@/hooks/usePlaygroundModels";
import { useDebugInfo } from "@/hooks/useDebugInfo";
import { useRequireAdmin } from "@/hooks/useRequireAdmin";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";

interface CapabilityProps {
    supportsStartFrame?: boolean;
    supportsEndFrame?: boolean;
    supportsReferenceImage?: boolean;
    supportsCharacterVideoReference?: boolean;
    supportsMultipleReferenceImages?: boolean;
    maxReferenceImages?: number | null;
    supportsAudio?: boolean;
    minDuration?: number;
    maxDuration?: number;
    supportedDurations?: number[];
    supportedAspectRatios?: string[];
    resolutions?: string[];
    asyncGeneration?: boolean;
    supportsMultiShotNarrative?: boolean;
    /**
     * Multi-shot narrative type (auto-inferred from capabilities):
     * - 'text+image' if supports_multi_shot_narrative && supports_reference_image
     * - 'text' if supports_multi_shot_narrative && !supports_reference_image
     * - null otherwise
     */
    multiShotNarrativeType?: 'text' | 'text+image' | null;
}

interface VideoGeneration {
    id: string;
    modelId: string;
    modelName: string;
    prompt: string;
    timestamp: number;
    status: 'pending' | 'processing' | 'completed' | 'failed';
    videoUrl?: string;
    taskId?: string;
    progress?: number;
    error?: string;
}

// Enhanced Image Uploader Component
function ImageUploader({
    label,
    value,
    onChange,
    onDelete,
    description,
    required = false
}: {
    label: string;
    value: string | null;
    onChange: (val: string) => void;
    onDelete?: () => void;
    description?: string;
    required?: boolean;
}) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [preview, setPreview] = useState<string | null>(value);
    const [isDragging, setIsDragging] = useState(false);

    useEffect(() => {
        setPreview(value);
    }, [value]);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onloadend = () => {
            const result = reader.result as string;
            setPreview(result);
            onChange(result);
        };
        reader.readAsDataURL(file);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files[0];
        if (file && file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onloadend = () => {
                const result = reader.result as string;
                setPreview(result);
                onChange(result);
            };
            reader.readAsDataURL(file);
        }
    };

    return (
        <div className="space-y-1.5">
            <div className="flex justify-between items-center">
                <label className="text-xs font-medium flex items-center gap-1">
                    {label}
                    {required && <span className="text-destructive">*</span>}
                </label>
                {value && onDelete && (
                    <Button
                        variant="ghost"
                        size="sm"
                        className="h-5 w-5 p-0 text-muted-foreground hover:text-destructive"
                        onClick={onDelete}
                    >
                        <X className="h-3 w-3" />
                    </Button>
                )}
            </div>
            {description && (
                <p className="text-[10px] text-muted-foreground">{description}</p>
            )}

            <div
                className={`relative border-2 border-dashed rounded-md p-2 transition-all ${isDragging
                    ? 'border-primary bg-primary/10 scale-[1.02]'
                    : preview
                        ? 'border-primary/50 bg-primary/5'
                        : 'border-muted-foreground/20 hover:border-primary/50'
                    }`}
                onDrop={handleDrop}
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
            >
                {preview ? (
                    <div className="relative group aspect-video bg-black/5 rounded overflow-hidden max-h-24">
                        <Image
                            src={preview}
                            alt={label}
                            fill
                            className="object-contain"
                            unoptimized
                        />
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <Button variant="secondary" size="sm" className="h-6 text-xs" onClick={() => fileInputRef.current?.click()}>
                                更换
                            </Button>
                        </div>
                    </div>
                ) : (
                    <div
                        className="flex flex-col items-center justify-center cursor-pointer py-3"
                        onClick={() => fileInputRef.current?.click()}
                    >
                        <Upload className={`h-5 w-5 mb-1 transition-colors ${isDragging ? 'text-primary' : 'text-muted-foreground opacity-50'}`} />
                        <p className="text-[10px] text-muted-foreground text-center">
                            {isDragging ? '松开以上传' : '点击或拖拽上传'}
                        </p>
                    </div>
                )}
                <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFileChange}
                />
            </div>
        </div>
    );
}

// Prompt Templates
const PROMPT_TEMPLATES = [
    { name: "电影航拍", prompt: "电影级航拍镜头，未来城市夜景，霓虹灯照亮天际线，慢速推进" },
    { name: "自然风光", prompt: "壮丽的自然风光，山川河流，日出时分，电影级画质" },
    { name: "人物特写", prompt: "人物特写镜头，柔和光线，电影级景深，情感丰富" },
    { name: "动作场景", prompt: "动态动作场景，快速移动，电影级运镜，紧张刺激" },
    { name: "科幻场景", prompt: "科幻未来场景，高科技设备，光影效果，未来感十足" },
    { name: "艺术风格", prompt: "艺术风格化场景，独特视觉风格，创意构图，视觉冲击" },
];

export default function VideoPlaygroundPage() {
    const { isLoading: isVerifying } = useRequireAdmin();

    // Use shared hooks
    const { models, isLoading, selectedModel, setSelectedModel, error, setError } = usePlaygroundModels({ type: "video" });
    const { showDebugSheet, setShowDebugSheet, aiProviderRequest, aiProviderResponse, extractDebugInfo } = useDebugInfo();

    // Video Specific State
    const [prompt, setPrompt] = useState("霓虹灯照亮的未来城市航拍电影镜头");
    const [startFrame, setStartFrame] = useState<string | null>(null);
    const [endFrame, setEndFrame] = useState<string | null>(null);
    const [characterRef, setCharacterRef] = useState<string | null>(null);
    const [duration, setDuration] = useState<number>(5);
    const [aspectRatio, setAspectRatio] = useState<string>("16:9");
    const [resolution, setResolution] = useState<string>("720p");
    const [withAudio, setWithAudio] = useState(false);
    const [videoResult, setVideoResult] = useState<{ videoData?: string; mimeType?: string; taskId?: string } | null>(null);
    const [generationHistory, setGenerationHistory] = useState<VideoGeneration[]>([]);
    const [selectedHistory, setSelectedHistory] = useState<VideoGeneration | null>(null);
    const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
    const [currentProgress, setCurrentProgress] = useState<number>(0);
    const [isGenerating, setIsGenerating] = useState(false);

    // Get capabilities from selected model
    const caps = (selectedModel?.detailedCapabilities as CapabilityProps) || {};
    const supportedAspectRatios = caps.supportedAspectRatios?.length
        ? caps.supportedAspectRatios
        : ["16:9", "9:16", "1:1", "4:3", "3:4"];
    const resolutions = caps.resolutions?.length ? caps.resolutions : ["720p"];

    // Multi-shot narrative: automatically enabled if model supports it
    // Note: Text is input in the main prompt, images are input in the reference image uploader
    // multiShotNarrativeType is auto-inferred from capabilities:
    // - 'text+image' if supports_multi_shot_narrative && supports_reference_image
    // - 'text' if supports_multi_shot_narrative && !supports_reference_image
    const supportsMultiShot = caps.supportsMultiShotNarrative === true;

    // Logging state
    const [logs, setLogs] = useState<{ time: string; message: string; type: 'info' | 'success' | 'error' | 'warning' }[]>([]);
    const logsEndRef = useRef<HTMLDivElement>(null);

    // Auto-scroll logs
    useEffect(() => {
        if (logsEndRef.current) {
            logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [logs]);

    const addLog = useCallback((message: string, type: 'info' | 'success' | 'error' | 'warning' = 'info') => {
        const time = new Date().toLocaleTimeString();
        setLogs(prev => [...prev, { time, message, type }]);
    }, []);

    // Polling function
    const pollTaskStatus = useCallback(async (taskId: string) => {
        try {
            addLog(`正在查询任务状态: ${taskId}...`, 'info');
            const res = await fetch(`/api/admin/playground/task/${taskId}`);

            if (!res.ok) {
                addLog(`查询失败: Status ${res.status}`, 'error');
                return;
            }

            const data = await res.json();

            if (data.status === 'completed' && (data.videoUrl || data.assetUrl)) {
                addLog(`任务完成! 视频已生成。`, 'success');
                setVideoResult({ videoData: data.videoUrl || data.assetUrl, mimeType: 'video/mp4', taskId });
                setCurrentProgress(100);
                if (pollingIntervalRef.current) {
                    clearInterval(pollingIntervalRef.current);
                    pollingIntervalRef.current = null;
                }
            } else if (data.status === 'failed') {
                const errorMsg = data.error || '生成失败';
                addLog(`任务失败: ${errorMsg}`, 'error');
                setError(errorMsg);
                if (pollingIntervalRef.current) {
                    clearInterval(pollingIntervalRef.current);
                    pollingIntervalRef.current = null;
                }
            } else {
                const progress = data.progress !== undefined ? data.progress : 0;
                addLog(`任务进行中: 状态=${data.status}, 进度=${progress}%`, 'info');
                if (data.progress !== undefined) {
                    setCurrentProgress(data.progress);
                }
            }
        } catch (err) {
            console.error('Polling error:', err);
            addLog(`查询出错: ${err instanceof Error ? err.message : String(err)}`, 'error');
        }
    }, [setError, addLog]);

    // Start polling when taskId is available
    useEffect(() => {
        if (videoResult?.taskId && !videoResult.videoData) {
            addLog(`开始轮询任务: ${videoResult.taskId}`, 'info');
            // Clear any existing interval before starting a new one
            if (pollingIntervalRef.current) {
                clearInterval(pollingIntervalRef.current);
            }
            const interval = setInterval(() => {
                pollTaskStatus(videoResult.taskId!);
            }, 3000);
            pollingIntervalRef.current = interval;
            return () => {
                clearInterval(interval);
                pollingIntervalRef.current = null;
            };
        } else if (videoResult?.videoData && pollingIntervalRef.current) {
            // Stop polling when videoData is available
            clearInterval(pollingIntervalRef.current);
            pollingIntervalRef.current = null;
        }
    }, [videoResult?.taskId, videoResult?.videoData, pollTaskStatus, addLog]);


    // Reset settings when model changes
    useEffect(() => {
        if (selectedModel && selectedModel.detailedCapabilities) {
            const modelCaps = selectedModel.detailedCapabilities as CapabilityProps;
            // Set default duration
            if (modelCaps.supportedDurations && modelCaps.supportedDurations.length > 0) {
                setDuration(modelCaps.supportedDurations[0]);
            } else if (modelCaps.maxDuration) {
                setDuration(Math.min(5, modelCaps.maxDuration));
            }
            // Set default aspect ratio
            if (modelCaps.supportedAspectRatios && modelCaps.supportedAspectRatios.length > 0) {
                setAspectRatio(modelCaps.supportedAspectRatios[0]);
            } else {
                setAspectRatio("16:9");
            }
            // Set default resolution
            if (modelCaps.resolutions && modelCaps.resolutions.length > 0) {
                setResolution(modelCaps.resolutions[0]);
            } else {
                setResolution("720p");
            }
        }
    }, [selectedModel]);

    const handleGenerate = async () => {
        if (!selectedModel) return;

        setIsGenerating(true);
        setError(null);
        setVideoResult(null);
        setCurrentProgress(0);
        setLogs([]); // Clear logs on new generation
        addLog(`准备开始生成: 模型=${selectedModel.name}`, 'info');

        try {
            const requestBody: Record<string, unknown> = {
                modelId: selectedModel.id,
                modelType: "video",
                prompt,
                duration,
                aspectRatio,
                resolution,
                withAudio,
            };

            if (startFrame) requestBody.startFrame = startFrame;
            if (endFrame) requestBody.endFrame = endFrame;
            if (characterRef) requestBody.characterReference = characterRef;

            // Add multi-shot narrative if model supports it (automatically enabled)
            // Note: Text is input in the main prompt, images are input in the reference image uploader (startFrame)
            // multiShotNarrativeType is auto-inferred from capabilities:
            // - 'text+image' if supports_multi_shot_narrative && supports_reference_image
            // - 'text' if supports_multi_shot_narrative && !supports_reference_image
            if (supportsMultiShot) {
                // Validate reference image limit for 'text+image' type multi-shot narrative
                // For multi-shot narrative, startFrame serves as the unified reference image for all shots
                if (caps.multiShotNarrativeType === 'text+image' && startFrame) {
                    if (caps.maxReferenceImages !== null && caps.maxReferenceImages !== undefined) {
                        if (caps.maxReferenceImages < 1) {
                            throw new Error(`模型最多支持 ${caps.maxReferenceImages} 个参考图，无法使用多镜头叙事`);
                        }
                    }
                }

                // Automatically enable multi-shot narrative mode if model supports it
                // The prompt text and reference image (startFrame) will be used for all shots
                requestBody.multiShotNarrative = true;
                addLog('已启用多镜头叙事模式', 'info');
            }

            addLog('发送生成请求...', 'info');
            const res = await fetch("/api/admin/playground/test", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(requestBody),
            });

            const data = await res.json();

            // Extract debug info
            extractDebugInfo(data);

            if (!res.ok) {
                throw new Error(data.error || "生成失败");
            }

            if (data.type === "video" && data.data) {
                addLog(`请求成功! TaskID=${data.data.taskId || 'Sync'}`, 'success');
                setVideoResult(data.data);

                // Add to history
                const newGeneration: VideoGeneration = {
                    id: Date.now().toString(),
                    modelId: selectedModel.id,
                    modelName: selectedModel.name,
                    prompt,
                    timestamp: Date.now(),
                    status: data.data.taskId ? 'pending' : 'completed',
                    videoUrl: data.data.videoData,
                    taskId: data.data.taskId,
                };
                setGenerationHistory(prev => [newGeneration, ...prev]);
            } else {
                console.log("Response:", data);
                addLog('收到未知格式响应', 'warning');
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : "发生错误";
            setError(errorMessage);
            addLog(`请求发生错误: ${errorMessage}`, 'error');
        } finally {
            setIsGenerating(false);
        }
    };

    const handleLoadTemplate = (template: typeof PROMPT_TEMPLATES[0]) => {
        setPrompt(template.prompt);
    };

    if (isVerifying) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <LoadingSpinner size="lg" text="正在验证权限..." />
            </div>
        );
    }

    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <PlaygroundLayout
            title="模型试验场 / 视频生成器"
            icon={Film}
            models={models}
            selectedModel={selectedModel}
            onModelChange={setSelectedModel}
            debugSheet={{
                open: showDebugSheet,
                onOpenChange: setShowDebugSheet,
                request: aiProviderRequest,
                response: aiProviderResponse,
            }}
            leftPanel={
                <div className="flex flex-col">
                    {/* Model Capabilities Card - Enhanced */}
                    {selectedModel && (
                        <div className="p-3 border-b bg-gradient-to-br from-primary/5 via-primary/5 to-transparent">
                            <div className="flex items-center justify-between mb-2">
                                <h3 className="text-xs font-semibold flex items-center gap-1.5">
                                    <Zap className="h-3.5 w-3.5 text-primary" />
                                    模型能力
                                </h3>
                                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary">
                                    {selectedModel.provider}
                                </span>
                            </div>
                            <div className="space-y-2">
                                <div className="grid grid-cols-2 gap-2 text-[10px]">
                                    {caps.minDuration !== undefined && caps.maxDuration !== undefined && (
                                        <div className="flex items-center gap-1.5 p-1.5 rounded bg-background/50">
                                            <Clock className="h-3 w-3 text-muted-foreground shrink-0" />
                                            <div className="min-w-0">
                                                <div className="text-muted-foreground truncate">时长</div>
                                                <div className="font-medium truncate">
                                                    {caps.supportedDurations
                                                        ? `${caps.supportedDurations.join(', ')}s`
                                                        : `${caps.minDuration}-${caps.maxDuration}s`}
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                    {caps.resolutions && caps.resolutions.length > 0 && (
                                        <div className="flex items-center gap-1.5 p-1.5 rounded bg-background/50">
                                            <Monitor className="h-3 w-3 text-muted-foreground shrink-0" />
                                            <div className="min-w-0">
                                                <div className="text-muted-foreground truncate">分辨率</div>
                                                <div className="font-medium truncate">{caps.resolutions.join(', ')}</div>
                                            </div>
                                        </div>
                                    )}
                                    {(caps.supportsReferenceImage || caps.supportsCharacterVideoReference) && (
                                        <div className="flex items-center gap-1.5 p-1.5 rounded bg-background/50">
                                            <ImageIcon className="h-3 w-3 text-muted-foreground shrink-0" />
                                            <div className="min-w-0">
                                                <div className="text-muted-foreground truncate">参考图</div>
                                                <div className="font-medium truncate">
                                                    {caps.supportsMultipleReferenceImages
                                                        ? `多图${caps.maxReferenceImages !== null && caps.maxReferenceImages !== undefined ? ` (最多${caps.maxReferenceImages}个)` : ''}`
                                                        : caps.maxReferenceImages !== null && caps.maxReferenceImages !== undefined
                                                            ? `最多${caps.maxReferenceImages}个`
                                                            : '单图'}
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                                <div className="flex flex-wrap gap-1">
                                    {caps.supportsStartFrame && (
                                        <span className="inline-flex items-center gap-0.5 text-[9px] bg-blue-500/10 text-blue-600 dark:text-blue-400 px-1.5 py-0.5 rounded border border-blue-500/20">
                                            <CheckCircle2 className="h-2.5 w-2.5" />
                                            起始帧
                                        </span>
                                    )}
                                    {caps.supportsEndFrame && (
                                        <span className="inline-flex items-center gap-0.5 text-[9px] bg-purple-500/10 text-purple-600 dark:text-purple-400 px-1.5 py-0.5 rounded border border-purple-500/20">
                                            <CheckCircle2 className="h-2.5 w-2.5" />
                                            结束帧
                                        </span>
                                    )}
                                    {(caps.supportsReferenceImage || caps.supportsCharacterVideoReference) && (
                                        <span className="inline-flex items-center gap-0.5 text-[9px] bg-green-500/10 text-green-600 dark:text-green-400 px-1.5 py-0.5 rounded border border-green-500/20">
                                            <CheckCircle2 className="h-2.5 w-2.5" />
                                            {caps.supportsCharacterVideoReference && !caps.supportsReferenceImage ? '角色视频参考' : '参考图像'}
                                            {caps.supportsMultipleReferenceImages && (
                                                <span className="ml-0.5 text-[8px] opacity-75">
                                                    (多图)
                                                </span>
                                            )}
                                            {caps.maxReferenceImages !== null && caps.maxReferenceImages !== undefined && (
                                                <span className="ml-0.5 text-[8px] opacity-75">
                                                    {caps.maxReferenceImages > 1 ? `最多${caps.maxReferenceImages}个` : ''}
                                                </span>
                                            )}
                                        </span>
                                    )}
                                    {caps.supportsAudio && (
                                        <span className="inline-flex items-center gap-0.5 text-[9px] bg-orange-500/10 text-orange-600 dark:text-orange-400 px-1.5 py-0.5 rounded border border-orange-500/20">
                                            <Music className="h-2.5 w-2.5" />
                                            音频
                                        </span>
                                    )}
                                    {caps.supportsMultiShotNarrative && (
                                        <span className="inline-flex items-center gap-0.5 text-[9px] bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 px-1.5 py-0.5 rounded border border-indigo-500/20">
                                            <Layers className="h-2.5 w-2.5" />
                                            多镜头
                                            {caps.multiShotNarrativeType && (
                                                <span className="ml-0.5 text-[8px] opacity-75">
                                                    ({caps.multiShotNarrativeType === 'text' ? '文字' : '文字+图'})
                                                </span>
                                            )}
                                        </span>
                                    )}
                                    {caps.asyncGeneration && (
                                        <span className="inline-flex items-center gap-0.5 text-[9px] bg-amber-500/10 text-amber-600 dark:text-amber-400 px-1.5 py-0.5 rounded border border-amber-500/20">
                                            <Info className="h-2.5 w-2.5" />
                                            异步
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="p-3 space-y-3">
                        {/* Prompt Templates */}
                        <div className="space-y-1.5">
                            <label className="text-xs font-medium flex items-center gap-1.5">
                                <Sparkles className="w-3 h-3" />
                                提示词模板
                            </label>
                            <div className="flex flex-wrap gap-1.5">
                                {PROMPT_TEMPLATES.map((template) => (
                                    <Button
                                        key={template.name}
                                        variant="outline"
                                        size="sm"
                                        className="text-[10px] h-6 px-2"
                                        onClick={() => handleLoadTemplate(template)}
                                    >
                                        {template.name}
                                    </Button>
                                ))}
                            </div>
                        </div>

                        {/* Text Prompt */}
                        <div className="space-y-1.5">
                            <label className="text-xs font-medium">文本提示</label>
                            <textarea
                                className="w-full min-h-[80px] rounded-md border border-input bg-background px-2.5 py-1.5 text-xs shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none"
                                placeholder="描述你要生成的视频..."
                                value={prompt}
                                onChange={(e) => setPrompt(e.target.value)}
                            />
                        </div>


                        {/* Model Specific Controls */}
                        {caps.supportsStartFrame && (
                            <ImageUploader
                                label="起始帧（关键帧）"
                                value={startFrame}
                                onChange={setStartFrame}
                                onDelete={() => setStartFrame(null)}
                                description="控制视频的第一帧"
                            />
                        )}

                        {caps.supportsEndFrame && (
                            <ImageUploader
                                label="结束帧"
                                value={endFrame}
                                onChange={setEndFrame}
                                onDelete={() => setEndFrame(null)}
                                description="控制视频的最后一帧"
                            />
                        )}

                        {(caps.supportsReferenceImage || caps.supportsCharacterVideoReference) && (
                            <ImageUploader
                                label={caps.supportsCharacterVideoReference && !caps.supportsReferenceImage ? "角色视频参考" : "参考图像"}
                                value={characterRef}
                                onChange={setCharacterRef}
                                onDelete={() => setCharacterRef(null)}
                                description={
                                    caps.supportsCharacterVideoReference && !caps.supportsReferenceImage
                                        ? "用于角色一致性（视频参考）"
                                        : supportsMultiShot && caps.multiShotNarrativeType === 'text+image'
                                            ? "用于风格和角色一致性，将应用到所有多镜头叙事镜头"
                                            : "用于风格和角色一致性"
                                }
                            />
                        )}

                        {/* Aspect Ratio, Resolution, Duration - In One Row */}
                        <div className="grid grid-cols-3 gap-3">
                            {/* Aspect Ratio Selector */}
                            <div className="space-y-1.5">
                                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">画面比例</label>
                                <div className="flex flex-wrap gap-1.5">
                                    {supportedAspectRatios.map((ratio) => (
                                        <button
                                            key={ratio}
                                            onClick={() => setAspectRatio(ratio)}
                                            className={`px-2 py-0.5 rounded-full text-[10px] font-medium transition-all ${aspectRatio === ratio
                                                ? "bg-primary text-primary-foreground shadow-sm"
                                                : "bg-muted/50 hover:bg-muted text-foreground"
                                                }`}
                                        >
                                            {ratio}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Resolution Selector */}
                            {resolutions.length > 0 && (
                                <div className="space-y-1.5">
                                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">分辨率</label>
                                    <div className="flex flex-wrap gap-1.5">
                                        {resolutions.map((res) => (
                                            <button
                                                key={res}
                                                onClick={() => setResolution(res)}
                                                className={`px-2 py-0.5 rounded-full text-[10px] font-medium transition-all ${resolution === res
                                                    ? "bg-primary text-primary-foreground shadow-sm"
                                                    : "bg-muted/50 hover:bg-muted text-foreground"
                                                    }`}
                                            >
                                                {res}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Duration Selector */}
                            <div className="space-y-1.5">
                                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    时长
                                </label>
                                {caps.supportedDurations ? (
                                    <div className="flex flex-wrap gap-1.5">
                                        {caps.supportedDurations.map((d) => (
                                            <button
                                                key={d}
                                                onClick={() => setDuration(d)}
                                                className={`px-2 py-0.5 rounded-full text-[10px] font-medium transition-all ${duration === d
                                                    ? "bg-primary text-primary-foreground shadow-sm"
                                                    : "bg-muted/50 hover:bg-muted text-foreground"
                                                    }`}
                                            >
                                                {d}秒
                                            </button>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="space-y-0.5">
                                        <input
                                            type="number"
                                            min={caps.minDuration || 1}
                                            max={caps.maxDuration || 10}
                                            step="0.5"
                                            value={duration}
                                            onChange={(e) => setDuration(Number(e.target.value))}
                                            className="w-full h-7 rounded-md border border-input bg-background px-2 text-xs"
                                        />
                                        <p className="text-[9px] text-muted-foreground">
                                            {caps.minDuration && caps.maxDuration
                                                ? `${caps.minDuration}-${caps.maxDuration}秒`
                                                : ''}
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>

                        {caps.supportsAudio && (
                            <div className="flex items-center justify-between border p-2 rounded-md bg-card/50">
                                <label htmlFor="audio-check" className="text-xs cursor-pointer select-none flex items-center gap-1.5">
                                    <Music className="w-3.5 h-3.5 text-muted-foreground" />
                                    生成音频
                                </label>
                                <button
                                    type="button"
                                    onClick={() => setWithAudio(!withAudio)}
                                    className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${withAudio ? "bg-primary" : "bg-muted"
                                        }`}
                                >
                                    <span
                                        className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${withAudio ? "translate-x-4" : "translate-x-0.5"
                                            }`}
                                    />
                                </button>
                            </div>
                        )}

                        <Button
                            onClick={handleGenerate}
                            disabled={isGenerating || !prompt}
                            className="w-full h-9 text-sm font-medium"
                            size="lg"
                        >
                            {isGenerating ? (
                                <>
                                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                    正在生成...
                                </>
                            ) : (
                                <>
                                    <Video className="h-3.5 w-3.5 mr-1.5" />
                                    生成视频
                                </>
                            )}
                        </Button>

                        {/* Progress Bar */}
                        {isGenerating && currentProgress > 0 && (
                            <div className="space-y-1">
                                <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                                    <span>生成进度</span>
                                    <span>{currentProgress}%</span>
                                </div>
                                <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-primary transition-all duration-300"
                                        style={{ width: `${currentProgress}%` }}
                                    />
                                </div>
                            </div>
                        )}

                        {error && (
                            <div className="p-2 rounded-md bg-destructive/10 text-destructive text-xs flex gap-1.5 items-start border border-destructive/20">
                                <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                                <span>{error}</span>
                            </div>
                        )}

                    </div>
                </div>
            }
            rightPanel={
                <>
                    {videoResult ? (
                        <div className="flex-1 flex flex-col p-4 overflow-auto">
                            <div className="w-full max-w-4xl mx-auto space-y-4">
                                {/* Compact Result Card */}
                                <Card className="shadow-lg border bg-card/50">
                                    <div className="p-3 border-b flex items-center justify-between bg-muted/20">
                                        <div className="flex items-center gap-2">
                                            <FileVideo className="h-4 w-4 text-primary" />
                                            <span className="text-sm font-medium">生成结果</span>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            {(aiProviderRequest || aiProviderResponse) && (
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-6 w-6"
                                                    onClick={() => setShowDebugSheet(true)}
                                                    title="查看调试信息"
                                                >
                                                    <Code className="h-3.5 w-3.5" />
                                                </Button>
                                            )}
                                        </div>
                                    </div>

                                    <div className="p-3">
                                        {videoResult.videoData ? (
                                            <div className="relative aspect-video bg-black/5 rounded-md overflow-hidden border">
                                                <video
                                                    src={
                                                        videoResult.videoData.startsWith('http')
                                                            ? videoResult.videoData
                                                            : `data:${videoResult.mimeType || 'video/mp4'};base64,${videoResult.videoData}`
                                                    }
                                                    controls
                                                    autoPlay
                                                    loop
                                                    className="w-full h-full object-contain"
                                                />
                                            </div>
                                        ) : (
                                            <div className="aspect-video bg-muted/20 rounded-md flex items-center justify-center border border-dashed">
                                                <div className="text-center space-y-2">
                                                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground mx-auto" />
                                                    <p className="text-xs text-muted-foreground">视频处理中...</p>
                                                </div>
                                            </div>
                                        )}
                                        <div className="mt-3 flex items-center justify-end gap-2">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                className="h-7 text-xs"
                                                onClick={() => {
                                                    if (videoResult.taskId) {
                                                        window.open(`/api/admin/playground/download/${videoResult.taskId}`, '_blank');
                                                        addLog(`开始下载视频: ${videoResult.taskId}`, 'info');
                                                    } else {
                                                        const link = document.createElement("a");
                                                        if (videoResult.videoData?.startsWith('http')) {
                                                            link.href = videoResult.videoData;
                                                        } else {
                                                            link.href = `data:${videoResult.mimeType || 'video/mp4'};base64,${videoResult.videoData}`;
                                                        }
                                                        link.download = `generated-video-${Date.now()}.${videoResult.mimeType?.split('/')[1] || 'mp4'}`;
                                                        link.click();
                                                        addLog('开始下载 (Direct)', 'info');
                                                    }
                                                }}
                                            >
                                                <Download className="h-3.5 w-3.5 mr-1.5" />
                                                下载视频
                                            </Button>
                                        </div>
                                    </div>
                                </Card>

                                {/* Compact Logs Console */}
                                {logs.length > 0 && (
                                    <div className="bg-muted/30 rounded-lg overflow-hidden border">
                                        <div className="bg-muted/50 px-3 py-1.5 flex items-center justify-between text-[10px] font-medium text-muted-foreground border-b">
                                            <span>运行日志</span>
                                            <Button variant="ghost" size="sm" className="h-4 w-4 p-0 hover:bg-muted" onClick={() => setLogs([])}>
                                                <X className="h-3 w-3" />
                                            </Button>
                                        </div>
                                        <div className="p-2 space-y-0.5 h-64 overflow-y-auto text-[10px] font-mono bg-card/50">
                                            {logs.map((log, i) => (
                                                <div key={i} className={`flex gap-2 ${log.type === 'error' ? 'text-red-500' :
                                                    log.type === 'success' ? 'text-green-500' :
                                                        log.type === 'warning' ? 'text-amber-500' :
                                                            'text-muted-foreground'
                                                    }`}>
                                                    <span className="opacity-50 shrink-0">[{log.time}]</span>
                                                    <span className="break-all">{log.message}</span>
                                                </div>
                                            ))}
                                            <div ref={logsEndRef} />
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className="h-full flex flex-col items-center justify-center text-center text-muted-foreground p-4">
                            <div className="w-24 h-24 bg-gradient-to-br from-primary/10 to-primary/5 rounded-xl mx-auto mb-4 flex items-center justify-center border border-primary/20">
                                <Video className="w-12 h-12 opacity-30" />
                            </div>
                            <p className="text-sm font-medium mb-1">输入提示词并点击生成</p>
                            {selectedModel && (
                                <p className="text-xs mt-1.5 text-muted-foreground">
                                    使用 <span className="font-medium text-foreground">{selectedModel.name}</span> 进行视频生成
                                </p>
                            )}
                            {supportsMultiShot && (
                                <p className="text-[10px] mt-3 px-3 py-1.5 rounded-md bg-indigo-500/10 text-indigo-600 border border-indigo-500/20">
                                    💡 此模型支持多镜头叙事功能
                                </p>
                            )}

                            {/* Logs Console for Empty State */}
                            {logs.length > 0 && (
                                <div className="mt-8 w-full max-w-2xl mx-auto text-left">
                                    <div className="bg-muted/30 rounded-lg overflow-hidden border">
                                        <div className="bg-muted/50 px-3 py-1.5 flex items-center justify-between text-[10px] font-medium text-muted-foreground border-b">
                                            <span>运行日志</span>
                                            <Button variant="ghost" size="sm" className="h-4 w-4 p-0 hover:bg-muted" onClick={() => setLogs([])}>
                                                <X className="h-3 w-3" />
                                            </Button>
                                        </div>
                                        <div className="p-2 space-y-0.5 max-h-80 overflow-y-auto text-[10px] font-mono bg-card/50">
                                            {logs.map((log, i) => (
                                                <div key={i} className={`flex gap-2 ${log.type === 'error' ? 'text-red-500' :
                                                    log.type === 'success' ? 'text-green-500' :
                                                        log.type === 'warning' ? 'text-amber-500' :
                                                            'text-muted-foreground'
                                                    }`}>
                                                    <span className="opacity-50 shrink-0">[{log.time}]</span>
                                                    <span className="break-all">{log.message}</span>
                                                </div>
                                            ))}
                                            <div ref={logsEndRef} />
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </>
            }
        />
    );
}
