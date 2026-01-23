"use client";

import { useEffect, useState, useRef } from "react";
import { Loader2, ArrowLeft, Video, Upload, AlertCircle, X, Music, Clock, Monitor, Info, CheckCircle2, Download } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import type { ModelDefinition } from "../types";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CompactSelect } from "@/components/ui/CompactSelect";
import { ChipSelector } from "@/components/ui/ChipSelector";

interface CapabilityProps {
    supportsStartFrame?: boolean;
    supportsEndFrame?: boolean;
    supportsReferenceImage?: boolean;
    supportsAudio?: boolean;
    minDuration?: number;
    maxDuration?: number;
    supportedDurations?: number[];
    supportedAspectRatios?: string[];
    resolutions?: string[];
    asyncGeneration?: boolean;
}

// Simple Image Uploader Component
function ImageUploader({ label, value, onChange, onDelete }: {
    label: string,
    value: string | null,
    onChange: (val: string) => void,
    onDelete?: () => void
}) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [preview, setPreview] = useState<string | null>(value);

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

    return (
        <div className="space-y-2">
            <div className="flex justify-between items-center">
                <label className="text-sm font-medium">{label}</label>
                {value && onDelete && (
                    <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive" onClick={onDelete}>
                        <X className="h-3 w-3" />
                    </Button>
                )}
            </div>

            <div
                className={`relative border-2 border-dashed rounded-lg p-4 transition-colors ${preview ? 'border-primary/50 bg-primary/5' : 'border-muted-foreground/20 hover:border-primary/50'
                    }`}
            >
                {preview ? (
                    <div className="relative group aspect-video bg-black/5 rounded overflow-hidden">
                        <Image
                            src={preview}
                            alt={label}
                            fill
                            className="object-contain"
                            unoptimized
                        />
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>更换</Button>
                        </div>
                    </div>
                ) : (
                    <div
                        className="flex flex-col items-center justify-center cursor-pointer py-4"
                        onClick={() => fileInputRef.current?.click()}
                    >
                        <Upload className="h-8 w-8 text-muted-foreground mb-2 opacity-50" />
                        <p className="text-xs text-muted-foreground text-center">点击上传</p>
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

export default function VideoPlaygroundPage() {
    // Shared State
    const [models, setModels] = useState<ModelDefinition[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedModel, setSelectedModel] = useState<ModelDefinition | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [error, setError] = useState<string | null>(null);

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

    // Get capabilities from selected model
    const caps = (selectedModel?.detailedCapabilities as CapabilityProps) || {};
    const supportedAspectRatios = caps.supportedAspectRatios?.length 
        ? caps.supportedAspectRatios 
        : ["16:9", "9:16", "1:1", "4:3", "3:4"];
    const resolutions = caps.resolutions?.length ? caps.resolutions : ["720p"];

    // Polling
    useEffect(() => {
        let pollInterval: NodeJS.Timeout;

        if (videoResult?.taskId && !videoResult.videoData) {
            pollInterval = setInterval(async () => {
                // In a real implementation this would check status API
            }, 2000);
        }

        return () => clearInterval(pollInterval);
    }, [videoResult]);

    useEffect(() => {
        const fetchModels = async () => {
            try {
                const res = await fetch("/api/models?admin=true&capabilities=true");
                const data = await res.json();
                const videoModels = data.models.filter((m: ModelDefinition) =>
                    m.type === "video" && m.enabled
                );
                setModels(videoModels);
                if (videoModels.length > 0) {
                    setSelectedModel(videoModels[0]);
                }
            } catch (error) {
                console.error("Failed to fetch models:", error);
                setError("加载模型失败");
            } finally {
                setIsLoading(false);
            }
        };

        fetchModels();
    }, []);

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

            const res = await fetch("/api/admin/playground/test", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(requestBody),
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || "生成失败");
            }

            if (data.type === "video" && data.data) {
                setVideoResult(data.data);
            } else {
                console.log("Response:", data);
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : "发生错误";
            setError(errorMessage);
        } finally {
            setIsGenerating(false);
        }
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-background flex flex-col h-screen overflow-hidden">
            {/* Header */}
            <div className="border-b bg-card px-4 py-3 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-4">
                    <Link href="/admin/playground">
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                            <ArrowLeft className="h-4 w-4" />
                        </Button>
                    </Link>
                    <h1 className="font-semibold text-lg">模型试验场 / 视频生成器</h1>
                </div>

                <div className="flex items-center gap-3">
                    <CompactSelect
                        label="模型"
                        value={selectedModel?.id || ""}
                        options={models.map(m => ({
                            value: m.id,
                            label: m.name,
                            description: m.provider,
                            badge: m.provider
                        }))}
                        onChange={(value) => setSelectedModel(models.find(m => m.id === value) || null)}
                    />
                </div>
            </div>

            {/* Main Content */}
            <div className="flex-1 flex overflow-hidden">
                {/* Left: Controls */}
                <div className="w-[420px] border-r bg-muted/5 flex flex-col overflow-y-auto shrink-0">
                    {/* Model Capabilities Card */}
                    {selectedModel && (
                        <div className="p-4 border-b bg-card/50">
                            <div className="flex items-center justify-between mb-3">
                                <h3 className="text-sm font-semibold">模型能力</h3>
                            </div>
                            <div className="space-y-2">
                                <div className="grid grid-cols-2 gap-2 text-xs">
                                    {caps.minDuration !== undefined && caps.maxDuration !== undefined && (
                                        <div className="flex items-center gap-1.5">
                                            <Clock className="h-3 w-3 text-muted-foreground" />
                                            <span className="text-muted-foreground">时长:</span>
                                            <span className="font-medium">
                                                {caps.supportedDurations 
                                                    ? `${caps.supportedDurations.join(', ')}s`
                                                    : `${caps.minDuration}-${caps.maxDuration}s`}
                                            </span>
                                        </div>
                                    )}
                                    {caps.resolutions && caps.resolutions.length > 0 && (
                                        <div className="flex items-center gap-1.5">
                                            <Monitor className="h-3 w-3 text-muted-foreground" />
                                            <span className="text-muted-foreground">分辨率:</span>
                                            <span className="font-medium">{caps.resolutions.join(', ')}</span>
                                        </div>
                                    )}
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {caps.supportsStartFrame && (
                                        <span className="inline-flex items-center gap-1 text-[10px] bg-blue-500/10 text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded">
                                            <CheckCircle2 className="h-3 w-3" />
                                            起始帧
                                        </span>
                                    )}
                                    {caps.supportsEndFrame && (
                                        <span className="inline-flex items-center gap-1 text-[10px] bg-purple-500/10 text-purple-600 dark:text-purple-400 px-2 py-0.5 rounded">
                                            <CheckCircle2 className="h-3 w-3" />
                                            结束帧
                                        </span>
                                    )}
                                    {caps.supportsReferenceImage && (
                                        <span className="inline-flex items-center gap-1 text-[10px] bg-green-500/10 text-green-600 dark:text-green-400 px-2 py-0.5 rounded">
                                            <CheckCircle2 className="h-3 w-3" />
                                            参考图像
                                        </span>
                                    )}
                                    {caps.supportsAudio && (
                                        <span className="inline-flex items-center gap-1 text-[10px] bg-orange-500/10 text-orange-600 dark:text-orange-400 px-2 py-0.5 rounded">
                                            <Music className="h-3 w-3" />
                                            音频
                                        </span>
                                    )}
                                    {caps.asyncGeneration && (
                                        <span className="inline-flex items-center gap-1 text-[10px] bg-amber-500/10 text-amber-600 dark:text-amber-400 px-2 py-0.5 rounded">
                                            <Info className="h-3 w-3" />
                                            异步生成
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="p-4 space-y-4">
                        <div className="space-y-2">
                            <label className="text-sm font-medium">文本提示</label>
                            <textarea
                                className="w-full min-h-[120px] rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none"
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
                            />
                        )}

                        {caps.supportsEndFrame && (
                            <ImageUploader
                                label="结束帧"
                                value={endFrame}
                                onChange={setEndFrame}
                                onDelete={() => setEndFrame(null)}
                            />
                        )}

                        {caps.supportsReferenceImage && (
                            <ImageUploader
                                label="参考图像"
                                value={characterRef}
                                onChange={setCharacterRef}
                                onDelete={() => setCharacterRef(null)}
                            />
                        )}

                        {/* Aspect Ratio Selector */}
                        <ChipSelector
                            label="画面比例"
                            value={aspectRatio}
                            onChange={(value) => value !== null && setAspectRatio(value)}
                            options={supportedAspectRatios.map(ratio => ({
                                value: ratio,
                                label: ratio
                            }))}
                        />

                        {/* Resolution Selector */}
                        {resolutions.length > 0 && (
                            <ChipSelector
                                label="分辨率"
                                value={resolution}
                                onChange={(value) => value !== null && setResolution(value)}
                                options={resolutions.map(res => ({
                                    value: res,
                                    label: res
                                }))}
                            />
                        )}

                        {/* Duration Selector */}
                        <div className="space-y-2">
                            <label className="text-sm font-medium flex items-center gap-2">
                                <Clock className="w-3.5 h-3.5" />
                                时长
                            </label>
                            {caps.supportedDurations ? (
                                <ChipSelector
                                    label=""
                                    value={duration.toString()}
                                    onChange={(val) => setDuration(Number(val))}
                                    options={caps.supportedDurations.map(d => ({
                                        value: d.toString(),
                                        label: `${d}秒`
                                    }))}
                                />
                            ) : (
                                <div className="space-y-1">
                                    <input
                                        type="number"
                                        min={caps.minDuration || 1}
                                        max={caps.maxDuration || 10}
                                        step="0.5"
                                        value={duration}
                                        onChange={(e) => setDuration(Number(e.target.value))}
                                        className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                                    />
                                    <p className="text-xs text-muted-foreground">
                                        {caps.minDuration && caps.maxDuration 
                                            ? `范围: ${caps.minDuration}-${caps.maxDuration}秒`
                                            : ''}
                                    </p>
                                </div>
                            )}
                        </div>

                        {caps.supportsAudio && (
                            <div className="flex items-center justify-between border p-3 rounded-md bg-card/50">
                                <label htmlFor="audio-check" className="text-sm cursor-pointer select-none flex items-center gap-2">
                                    <Music className="w-4 h-4 text-muted-foreground" />
                                    生成音频
                                </label>
                                <button
                                    type="button"
                                    onClick={() => setWithAudio(!withAudio)}
                                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                                        withAudio ? "bg-primary" : "bg-muted"
                                    }`}
                                >
                                    <span
                                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                                            withAudio ? "translate-x-5" : "translate-x-0.5"
                                        }`}
                                    />
                                </button>
                            </div>
                        )}

                        <Button
                            onClick={handleGenerate}
                            disabled={isGenerating || !prompt}
                            className="w-full"
                            size="lg"
                        >
                            {isGenerating ? (
                                <>
                                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                    正在生成...
                                </>
                            ) : (
                                <>
                                    <Video className="h-4 w-4 mr-2" />
                                    生成视频
                                </>
                            )}
                        </Button>

                        {error && (
                            <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm flex gap-2 items-start">
                                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                                <span>{error}</span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Right: Result */}
                <div className="flex-1 bg-muted/20 flex flex-col overflow-hidden relative">
                    {videoResult ? (
                        <div className="flex-1 flex flex-col items-center justify-center p-8 overflow-auto">
                            {videoResult.videoData ? (
                                <Card className="max-w-full max-h-full shadow-lg">
                                    <CardHeader className="pb-3">
                                        <div className="flex items-center justify-between">
                                            <CardTitle className="text-base">生成结果</CardTitle>
                                            {videoResult.videoData && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className="gap-2"
                                                    onClick={() => {
                                                        const link = document.createElement("a");
                                                        if (videoResult.videoData?.startsWith('http')) {
                                                            link.href = videoResult.videoData;
                                                        } else {
                                                            link.href = `data:${videoResult.mimeType || 'video/mp4'};base64,${videoResult.videoData}`;
                                                        }
                                                        link.download = `generated-video.${videoResult.mimeType?.split('/')[1] || 'mp4'}`;
                                                        link.click();
                                                    }}
                                                >
                                                    <Download className="h-4 w-4" />
                                                    下载
                                                </Button>
                                            )}
                                        </div>
                                    </CardHeader>
                                    <CardContent className="p-0">
                                        <div className="relative bg-black rounded-b-lg overflow-hidden">
                                            {videoResult.videoData.startsWith('http') ? (
                                                <video
                                                    controls
                                                    loop
                                                    autoPlay
                                                    className="max-w-full max-h-[70vh] w-full"
                                                    src={videoResult.videoData}
                                                />
                                            ) : (
                                                <video
                                                    controls
                                                    loop
                                                    autoPlay
                                                    className="max-w-full max-h-[70vh] w-full"
                                                    src={`data:${videoResult.mimeType || 'video/mp4'};base64,${videoResult.videoData}`}
                                                />
                                            )}
                                        </div>
                                    </CardContent>
                                </Card>
                            ) : videoResult.taskId ? (
                                <Card className="max-w-md">
                                    <CardHeader>
                                        <CardTitle className="text-base flex items-center gap-2">
                                            <Loader2 className="w-5 h-5 animate-spin text-primary" />
                                            已加入队列
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        <div className="space-y-2">
                                            <p className="text-sm text-muted-foreground">任务 ID：</p>
                                            <code className="text-xs bg-muted px-2 py-1 rounded block break-all">
                                                {videoResult.taskId}
                                            </code>
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            视频生成通常需要 2-5 分钟，请稍候...
                                        </p>
                                        <Button 
                                            variant="outline" 
                                            size="sm" 
                                            className="w-full" 
                                            onClick={() => setVideoResult(null)}
                                        >
                                            清除任务
                                        </Button>
                                    </CardContent>
                                </Card>
                            ) : null}
                        </div>
                    ) : (
                        <div className="h-full flex flex-col items-center justify-center text-center text-muted-foreground p-6">
                            <div className="w-24 h-24 bg-muted rounded-xl mx-auto mb-4 flex items-center justify-center">
                                <Video className="w-10 h-10 opacity-20" />
                            </div>
                            <p className="text-sm">输入提示词并点击生成</p>
                            {selectedModel && (
                                <p className="text-xs mt-2 text-muted-foreground">
                                    使用 {selectedModel.name} 进行视频生成
                                </p>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
