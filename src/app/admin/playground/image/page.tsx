"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Code, Download, Image as ImageIcon, Loader2, Maximize2, Monitor, Plus, X, Zap } from "lucide-react";
import Image from "next/image";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/card";
import { ChipSelector } from "@/components/ui/ChipSelector";
import { PlaygroundLayout } from "@/components/admin/playground/PlaygroundLayout";
import { usePlaygroundModels } from "@/hooks/usePlaygroundModels";
import { useDebugInfo } from "@/hooks/useDebugInfo";
import { useRequireAdmin } from "@/hooks/useRequireAdmin";
import { PlaygroundLogs, Log } from "@/components/admin/playground/PlaygroundLogs";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";

interface ImageCapabilityProps {
    supportsAspectRatio?: boolean;
    supportsResolution?: boolean;
    supportsReferenceImages?: boolean;
    maxReferenceImages?: number;
    defaultAspectRatio?: string;
    defaultResolution?: string;
    supportedAspectRatios?: string[];
}

interface GeneratedImage {
    imageData: string;
    mimeType?: string;
}

interface ImageResultState {
    imageData?: string;
    mimeType?: string;
    taskId?: string;
    images?: GeneratedImage[];
}

interface ImageApiData extends ImageResultState { }

function normalizeDisplayImages(result: ImageResultState | null): GeneratedImage[] {
    if (!result) return [];
    if (result.images && result.images.length > 0) return result.images;
    if (result.imageData) {
        return [{ imageData: result.imageData, mimeType: result.mimeType || "image/png" }];
    }
    return [];
}

function getImageCount(data: ImageApiData): number {
    if (Array.isArray(data.images) && data.images.length > 0) return data.images.length;
    return data.imageData ? 1 : 0;
}

// Compact reference image slot
function ReferenceImageSlot({ index, value, onChange, onDelete }: {
    index: number,
    value: string | null,
    onChange: (val: string) => void,
    onDelete: () => void
}) {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onloadend = () => {
            onChange(reader.result as string);
        };
        reader.readAsDataURL(file);
    };

    return (
        <div className="relative group">
            {value ? (
                <div className="relative w-20 h-20 rounded-lg overflow-hidden border-2 border-primary/30 bg-muted">
                    <Image src={value} alt={`Reference ${index + 1}`} fill className="object-cover" unoptimized />
                    <button
                        onClick={onDelete}
                        className="absolute top-1 right-1 w-5 h-5 bg-black/60 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                        <X className="w-3 h-3 text-white" />
                    </button>
                </div>
            ) : (
                <button
                    onClick={() => fileInputRef.current?.click()}
                    className="w-20 h-20 rounded-lg border-2 border-dashed border-muted-foreground/30 hover:border-primary/50 flex items-center justify-center transition-colors"
                >
                    <Plus className="w-5 h-5 text-muted-foreground/50" />
                </button>
            )}
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
            />
        </div>
    );
}

export default function ImagePlaygroundPage() {
    const { isLoading: isVerifying } = useRequireAdmin();

    // Use shared hooks - image page needs both "image" and "image_edit" types
    const { models, isLoading, selectedModel, setSelectedModel, error, setError } = usePlaygroundModels({ type: "image" });
    const { showDebugSheet, setShowDebugSheet, aiProviderRequest, aiProviderResponse, extractDebugInfo } = useDebugInfo();

    // Image Specific State
    const [isGenerating, setIsGenerating] = useState(false);
    const [prompt, setPrompt] = useState("霓虹灯下的赛博朋克城市，写实、细节丰富");
    const [negativePrompt, setNegativePrompt] = useState("");
    const [aspectRatio, setAspectRatio] = useState("16:9");
    const [resolution, setResolution] = useState<string>("");
    const [referenceImages, setReferenceImages] = useState<(string | null)[]>([null]);
    const [imageResult, setImageResult] = useState<ImageResultState | null>(null);
    const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);

    // Logging state
    const [logs, setLogs] = useState<Log[]>([]);

    const addLog = (message: string, type: 'info' | 'success' | 'error' | 'warning' = 'info') => {
        const time = new Date().toLocaleTimeString();
        setLogs(prev => [...prev, { time, message, type }]);
    };

    const stopPolling = () => {
        if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current);
            pollingIntervalRef.current = null;
        }
    };

    const applyImageResult = (data: ImageApiData, taskId?: string) => {
        const count = getImageCount(data);
        setImageResult({
            imageData: data.imageData,
            mimeType: data.mimeType || "image/png",
            taskId: taskId ?? data.taskId,
            images: data.images,
        });
        setIsGenerating(false);
        return count;
    };

    // Polling function
    const pollTaskStatus = async (taskId: string) => {
        try {
            addLog(`正在查询任务状态: ${taskId}...`, 'info');
            const res = await fetch(`/api/admin/playground/image-task/${taskId}`);

            if (!res.ok) {
                addLog(`查询失败: Status ${res.status}`, 'error');
                return;
            }

            const data = await res.json();

            if (data.status === 'completed' && (data.imageData || (Array.isArray(data.images) && data.images.length > 0))) {
                addLog("任务完成! 图像已生成。", "success");
                const count = applyImageResult(data, taskId);
                addLog(`任务完成（${count}张）`, "success");
                stopPolling();
            } else if (data.status === 'failed') {
                const errorMsg = data.error || '生成失败';
                addLog(`任务失败: ${errorMsg}`, 'error');
                setError(errorMsg);
                setIsGenerating(false);
                stopPolling();
            } else {
                const progress = data.progress !== undefined ? data.progress : 0;
                addLog(`任务进行中: 状态=${data.status}, 进度=${progress}%`, 'info');
            }
        } catch (err) {
            console.error('Polling error:', err);
            addLog(`查询出错: ${err instanceof Error ? err.message : String(err)}`, 'error');
        }
    };

    // Start polling when taskId is available
    useEffect(() => {
        const hasResolvedImages = normalizeDisplayImages(imageResult).length > 0;
        if (imageResult?.taskId && !hasResolvedImages) {
            addLog(`开始轮询任务: ${imageResult.taskId}`, 'info');
            // Clear any existing interval before starting a new one
            stopPolling();
            const interval = setInterval(() => {
                pollTaskStatus(imageResult.taskId!);
            }, 3000);
            pollingIntervalRef.current = interval;
            return () => {
                clearInterval(interval);
                pollingIntervalRef.current = null;
            };
        } else if (hasResolvedImages && pollingIntervalRef.current) {
            // Stop polling when imageData is available
            stopPolling();
        }
    }, [imageResult]);

    // Get capabilities from selected model
    const caps = (selectedModel?.detailedCapabilities as ImageCapabilityProps) || {};
    const maxRefs = caps.maxReferenceImages || 5;
    const supportedAspectRatios = caps.supportedAspectRatios?.length ? caps.supportedAspectRatios : ["1:1", "16:9", "9:16", "4:3", "3:4"];

    // Resolution presets
    const resolutionPresets = [
        { value: "1K", label: "1K (1024x1024)" },
        { value: "2K", label: "2K (1920x1920)" },
        { value: "4K", label: "4K (4096x4096)" },
    ];


    // Reset aspect ratio and resolution when model changes
    useEffect(() => {
        if (selectedModel) {
            if (caps.defaultAspectRatio) {
                setAspectRatio(caps.defaultAspectRatio);
            }
            if (caps.defaultResolution) {
                // Extract resolution preset from default (e.g., "1920x1920" -> "2K")
                const defaultRes = caps.defaultResolution;
                if (defaultRes.includes("1024")) {
                    setResolution("1K");
                } else if (defaultRes.includes("1920")) {
                    setResolution("2K");
                } else if (defaultRes.includes("4096")) {
                    setResolution("4K");
                } else {
                    setResolution("");
                }
            } else {
                setResolution("");
            }
        }
    }, [selectedModel, caps.defaultAspectRatio, caps.defaultResolution]);

    // Manage reference images array
    const updateReferenceImage = (index: number, value: string | null) => {
        const newRefs = [...referenceImages];
        newRefs[index] = value;

        // Add empty slot if we filled the last one and haven't hit max
        if (value && index === newRefs.length - 1 && newRefs.length < maxRefs) {
            newRefs.push(null);
        }

        setReferenceImages(newRefs);
    };

    const deleteReferenceImage = (index: number) => {
        const newRefs = referenceImages.filter((_, i) => i !== index);
        if (newRefs.length === 0 || newRefs.every(r => r !== null)) {
            newRefs.push(null);
        }
        setReferenceImages(newRefs);
    };

    const handleGenerate = async () => {
        if (!selectedModel) return;

        setIsGenerating(true);
        setError(null);
        setImageResult(null);
        setLogs([]); // Clear logs on new generation
        addLog(`开始生成图像...`, 'info');

        try {
            // Collect valid reference images
            const validRefs = referenceImages
                .filter((r): r is string => r !== null)
                .map(r => ({ data: r }));

            const requestBody: Record<string, unknown> = {
                modelId: selectedModel.id,
                modelType: selectedModel.type,
                prompt,
                negativePrompt,
                aspectRatio,
            };

            if (validRefs.length > 0 && caps.supportsReferenceImages) {
                requestBody.referenceImages = validRefs;
            }

            // Add resolution if supported and specified
            if (caps.supportsResolution && resolution) {
                requestBody.resolution = resolution;
            }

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

            if (data.type === "image" && data.data) {
                if (data.data.taskId) {
                    addLog(`请求成功! TaskID=${data.data.taskId}`, 'success');
                    setImageResult({ taskId: data.data.taskId });
                    // Don't set isGenerating to false yet, we need to poll
                } else if (data.data.imageData || (Array.isArray(data.data.images) && data.data.images.length > 0)) {
                    // Sync result (unlikely for Apimart now, but good fallback)
                    const count = applyImageResult(data.data);
                    addLog(`图像生成成功（${count}张）`, 'success');
                }
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : "发生错误";
            setError(errorMessage);
            addLog(`生成失败: ${errorMessage}`, 'error');
            setIsGenerating(false);
        }
    };

    const downloadImage = (index: number = 0) => {
        const target = displayImages[index];
        if (!target) return;
        const link = document.createElement("a");
        const mimeType = target.mimeType || "image/png";
        link.href = `data:${mimeType};base64,${target.imageData}`;
        link.download = `generated-image-${index + 1}.${mimeType.split("/")[1] || "png"}`;
        link.click();
    };

    const downloadAllImages = () => {
        if (displayImages.length === 0) return;
        displayImages.forEach((_, index) => downloadImage(index));
    };

    const displayImages = useMemo(() => normalizeDisplayImages(imageResult), [imageResult]);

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
            title="模型试验场 / 图像生成器"
            icon={ImageIcon}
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
                                    {caps.defaultAspectRatio && (
                                        <div className="flex items-center gap-1.5 p-1.5 rounded bg-background/50">
                                            <Maximize2 className="h-3 w-3 text-muted-foreground shrink-0" />
                                            <div className="min-w-0">
                                                <div className="text-muted-foreground truncate">默认比例</div>
                                                <div className="font-medium truncate">{caps.defaultAspectRatio}</div>
                                            </div>
                                        </div>
                                    )}
                                    {caps.defaultResolution && (
                                        <div className="flex items-center gap-1.5 p-1.5 rounded bg-background/50">
                                            <Monitor className="h-3 w-3 text-muted-foreground shrink-0" />
                                            <div className="min-w-0">
                                                <div className="text-muted-foreground truncate">默认分辨率</div>
                                                <div className="font-medium truncate">{caps.defaultResolution}</div>
                                            </div>
                                        </div>
                                    )}
                                    {caps.supportsReferenceImages && (
                                        <div className="flex items-center gap-1.5 p-1.5 rounded bg-background/50">
                                            <ImageIcon className="h-3 w-3 text-muted-foreground shrink-0" />
                                            <div className="min-w-0">
                                                <div className="text-muted-foreground truncate">参考图</div>
                                                <div className="font-medium truncate">
                                                    {caps.maxReferenceImages !== null && caps.maxReferenceImages !== undefined
                                                        ? `最多${caps.maxReferenceImages}个`
                                                        : '支持'}
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                                <div className="flex flex-wrap gap-1">
                                    {caps.supportsAspectRatio && (
                                        <span className="inline-flex items-center gap-0.5 text-[9px] bg-blue-500/10 text-blue-600 dark:text-blue-400 px-1.5 py-0.5 rounded border border-blue-500/20">
                                            <CheckCircle2 className="h-2.5 w-2.5" />
                                            宽高比
                                        </span>
                                    )}
                                    {caps.supportsResolution && (
                                        <span className="inline-flex items-center gap-0.5 text-[9px] bg-purple-500/10 text-purple-600 dark:text-purple-400 px-1.5 py-0.5 rounded border border-purple-500/20">
                                            <CheckCircle2 className="h-2.5 w-2.5" />
                                            分辨率
                                        </span>
                                    )}
                                    {caps.supportsReferenceImages && (
                                        <span className="inline-flex items-center gap-0.5 text-[9px] bg-green-500/10 text-green-600 dark:text-green-400 px-1.5 py-0.5 rounded border border-green-500/20">
                                            <CheckCircle2 className="h-2.5 w-2.5" />
                                            参考图像
                                            {caps.maxReferenceImages !== null && caps.maxReferenceImages !== undefined && caps.maxReferenceImages > 1 && (
                                                <span className="ml-0.5 text-[8px] opacity-75">
                                                    (最多{caps.maxReferenceImages}个)
                                                </span>
                                            )}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="p-3 space-y-3">
                        {/* Text Prompt */}
                        <div className="space-y-1.5">
                            <label className="text-xs font-medium">文本提示</label>
                            <textarea
                                className="w-full min-h-[80px] rounded-md border border-input bg-background px-2.5 py-1.5 text-xs shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none"
                                placeholder="描述你要生成的图像..."
                                value={prompt}
                                onChange={(e) => setPrompt(e.target.value)}
                            />
                        </div>

                        {/* Negative Prompt */}
                        <div className="space-y-1.5">
                            <label className="text-xs font-medium">负向提示词</label>
                            <textarea
                                className="w-full min-h-[60px] rounded-md border border-input bg-background px-2.5 py-1.5 text-xs shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none"
                                placeholder="不希望出现的内容..."
                                value={negativePrompt}
                                onChange={(e) => setNegativePrompt(e.target.value)}
                            />
                        </div>

                        {/* Reference Images - Only show if model supports it */}
                        {caps.supportsReferenceImages && (
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-medium flex items-center gap-1.5">
                                        <ImageIcon className="w-3 h-3" />
                                        参考图像
                                    </label>
                                    <span className="text-[10px] text-muted-foreground">
                                        {referenceImages.filter(r => r !== null).length} / {maxRefs}
                                    </span>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {referenceImages.slice(0, maxRefs).map((ref, i) => (
                                        <ReferenceImageSlot
                                            key={i}
                                            index={i}
                                            value={ref}
                                            onChange={(val) => updateReferenceImage(i, val)}
                                            onDelete={() => deleteReferenceImage(i)}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Aspect Ratio - Dynamic based on model */}
                        {caps.supportsAspectRatio && (
                            <ChipSelector
                                label="画面比例"
                                value={aspectRatio}
                                onChange={(value) => value !== null && setAspectRatio(value)}
                                options={supportedAspectRatios.map(ratio => ({
                                    value: ratio,
                                    label: ratio
                                }))}
                            />
                        )}

                        {/* Resolution - Only show if model supports it */}
                        {caps.supportsResolution && (
                            <ChipSelector
                                label="分辨率"
                                value={resolution || null}
                                onChange={(value) => setResolution(value || "")}
                                options={resolutionPresets}
                                allowNull
                                note={caps.defaultResolution ? `默认: ${caps.defaultResolution}` : undefined}
                            />
                        )}

                        <Button
                            className="w-full"
                            size="sm"
                            onClick={handleGenerate}
                            disabled={isGenerating || !prompt}
                        >
                            {isGenerating ? (
                                <>
                                    <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                                    正在生成...
                                </>
                            ) : (
                                <>
                                    <ImageIcon className="mr-2 h-3.5 w-3.5" />
                                    生成图像
                                </>
                            )}
                        </Button>

                        {error && (
                            <div className="p-2 rounded-md bg-destructive/10 text-destructive text-xs flex gap-1.5 items-start">
                                <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                                <span>{error}</span>
                            </div>
                        )}
                    </div>
                </div>
            }
            rightPanel={
                <>
                    {displayImages.length > 0 ? (
                        <div className="flex-1 flex flex-col p-4 overflow-auto">
                            <div className="w-full max-w-4xl mx-auto space-y-4">
                                <Card className="shadow-lg border bg-card/50">
                                    <div className="p-3 border-b flex items-center justify-between bg-muted/20">
                                        <div className="flex items-center gap-2">
                                            <ImageIcon className="h-4 w-4 text-primary" />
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
                                        {displayImages.length === 1 ? (
                                            <div className="relative bg-black/5 rounded-md overflow-hidden border">
                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                <img
                                                    src={`data:${displayImages[0].mimeType || "image/png"};base64,${displayImages[0].imageData}`}
                                                    alt="生成结果"
                                                    className="max-h-[70vh] w-auto object-contain mx-auto"
                                                />
                                            </div>
                                        ) : (
                                            <div className="grid grid-cols-2 gap-3">
                                                {displayImages.map((img, idx) => (
                                                    <div key={idx} className="relative bg-black/5 rounded-md overflow-hidden border">
                                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                                        <img
                                                            src={`data:${img.mimeType || "image/png"};base64,${img.imageData}`}
                                                            alt={`生成结果 ${idx + 1}`}
                                                            className="max-h-[45vh] w-full object-contain mx-auto"
                                                        />
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                        <div className="mt-3 flex items-center justify-end gap-2">
                                            {displayImages.length > 1 && (
                                                <Button
                                                    onClick={() => {
                                                        downloadAllImages();
                                                        addLog('开始批量下载图片', 'info');
                                                    }}
                                                    variant="outline"
                                                    size="sm"
                                                    className="h-7 text-xs"
                                                >
                                                    <Download className="h-3.5 w-3.5 mr-1.5" />
                                                    下载全部
                                                </Button>
                                            )}
                                            <Button
                                                onClick={() => {
                                                    downloadImage();
                                                    addLog('开始下载图片', 'info');
                                                }}
                                                variant="outline"
                                                size="sm"
                                                className="h-7 text-xs"
                                            >
                                                <Download className="h-3.5 w-3.5 mr-1.5" />
                                                下载图片
                                            </Button>
                                        </div>
                                    </div>
                                </Card>

                                {/* Compact Logs Console */}
                                <PlaygroundLogs
                                    logs={logs}
                                    onClear={() => setLogs([])}
                                    height="h-64"
                                />
                            </div>
                        </div>
                    ) : (
                        <div className="h-full flex flex-col items-center justify-center text-center text-muted-foreground p-4">
                            <div className="w-24 h-24 bg-gradient-to-br from-primary/10 to-primary/5 rounded-xl mx-auto mb-4 flex items-center justify-center border border-primary/20">
                                <ImageIcon className="w-12 h-12 opacity-30" />
                            </div>
                            <p className="text-sm font-medium mb-1">输入提示词并点击生成</p>
                            {selectedModel && (
                                <p className="text-xs mt-1.5 text-muted-foreground">
                                    使用 <span className="font-medium text-foreground">{selectedModel.name}</span> 进行图像生成
                                </p>
                            )}

                            {/* Logs Console for Empty State */}
                            <div className="mt-8 w-full max-w-2xl mx-auto text-left">
                                <PlaygroundLogs
                                    logs={logs}
                                    onClear={() => setLogs([])}
                                    height="max-h-80"
                                />
                            </div>
                        </div>
                    )}
                </>
            }
        />
    );
}
