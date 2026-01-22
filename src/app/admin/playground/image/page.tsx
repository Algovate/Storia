"use client";

import { useEffect, useState, useRef } from "react";
import { Loader2, ArrowLeft, AlertCircle, X, Image as ImageIcon, Plus, Info, Maximize2, Download, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import type { ModelDefinition } from "../types";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CompactSelect } from "@/components/ui/CompactSelect";
import { ChipSelector } from "@/components/ui/ChipSelector";

interface ImageCapabilityProps {
    supportsAspectRatio?: boolean;
    supportsResolution?: boolean;
    supportsReferenceImages?: boolean;
    maxReferenceImages?: number;
    defaultAspectRatio?: string;
    defaultResolution?: string;
    supportedAspectRatios?: string[];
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
    // Shared State
    const [models, setModels] = useState<ModelDefinition[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedModel, setSelectedModel] = useState<ModelDefinition | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Image Specific State
    const [prompt, setPrompt] = useState("霓虹灯下的赛博朋克城市，写实、细节丰富");
    const [negativePrompt, setNegativePrompt] = useState("");
    const [aspectRatio, setAspectRatio] = useState("16:9");
    const [resolution, setResolution] = useState<string>("");
    const [referenceImages, setReferenceImages] = useState<(string | null)[]>([null]);
    const [imageResult, setImageResult] = useState<{ imageData: string; mimeType: string } | null>(null);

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

    useEffect(() => {
        const fetchModels = async () => {
            try {
                const res = await fetch("/api/models?admin=true&capabilities=true");
                const data = await res.json();
                const imageModels = data.models.filter((m: ModelDefinition) =>
                    (m.type === "image" || m.type === "image_edit") && m.enabled
                );
                setModels(imageModels);
                if (imageModels.length > 0) {
                    setSelectedModel(imageModels[0]);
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

            if (!res.ok) {
                throw new Error(data.error || "生成失败");
            }

            if (data.type === "image" && data.data) {
                setImageResult(data.data);
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : "发生错误";
            setError(errorMessage);
        } finally {
            setIsGenerating(false);
        }
    };

    const downloadImage = () => {
        if (!imageResult) return;
        const link = document.createElement("a");
        link.href = `data:${imageResult.mimeType};base64,${imageResult.imageData}`;
        link.download = `generated-image.${imageResult.mimeType.split("/")[1]}`;
        link.click();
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
                    <h1 className="font-semibold text-lg">模型试验场 / 图像生成器</h1>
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
                                    {caps.defaultAspectRatio && (
                                        <div className="flex items-center gap-1.5">
                                            <Maximize2 className="h-3 w-3 text-muted-foreground" />
                                            <span className="text-muted-foreground">默认比例:</span>
                                            <span className="font-medium">{caps.defaultAspectRatio}</span>
                                        </div>
                                    )}
                                    {caps.defaultResolution && (
                                        <div className="flex items-center gap-1.5">
                                            <Info className="h-3 w-3 text-muted-foreground" />
                                            <span className="text-muted-foreground">默认分辨率:</span>
                                            <span className="font-medium">{caps.defaultResolution}</span>
                                        </div>
                                    )}
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {caps.supportsAspectRatio && (
                                        <span className="inline-flex items-center gap-1 text-[10px] bg-blue-500/10 text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded">
                                            <CheckCircle2 className="h-3 w-3" />
                                            宽高比
                                        </span>
                                    )}
                                    {caps.supportsResolution && (
                                        <span className="inline-flex items-center gap-1 text-[10px] bg-purple-500/10 text-purple-600 dark:text-purple-400 px-2 py-0.5 rounded">
                                            <CheckCircle2 className="h-3 w-3" />
                                            分辨率
                                        </span>
                                    )}
                                    {caps.supportsReferenceImages && (
                                        <span className="inline-flex items-center gap-1 text-[10px] bg-green-500/10 text-green-600 dark:text-green-400 px-2 py-0.5 rounded">
                                            <ImageIcon className="h-3 w-3" />
                                            参考图像 ({maxRefs})
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="p-4 space-y-4">
                        <div className="space-y-2">
                            <label className="text-sm font-medium">提示词</label>
                            <textarea
                                className="w-full min-h-[120px] rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none"
                                placeholder="描述你要生成的图像..."
                                value={prompt}
                                onChange={(e) => setPrompt(e.target.value)}
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium">负向提示词</label>
                            <textarea
                                className="w-full min-h-[80px] rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none"
                                placeholder="不希望出现的内容..."
                                value={negativePrompt}
                                onChange={(e) => setNegativePrompt(e.target.value)}
                            />
                        </div>

                        {/* Reference Images - Only show if model supports it */}
                        {caps.supportsReferenceImages && (
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <label className="text-sm font-medium flex items-center gap-2">
                                        <ImageIcon className="w-3.5 h-3.5" />
                                        参考图像
                                    </label>
                                    <span className="text-xs text-muted-foreground">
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
                            size="lg"
                            onClick={handleGenerate}
                            disabled={isGenerating || !prompt}
                        >
                            {isGenerating ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    正在生成...
                                </>
                            ) : (
                                <>
                                    <ImageIcon className="mr-2 h-4 w-4" />
                                    生成图像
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
                    {imageResult ? (
                        <div className="flex-1 flex flex-col items-center justify-center p-8 overflow-auto">
                            <Card className="max-w-full max-h-full shadow-lg">
                                <CardHeader className="pb-3">
                                    <div className="flex items-center justify-between">
                                        <CardTitle className="text-base">生成结果</CardTitle>
                                        <Button
                                            onClick={downloadImage}
                                            variant="outline"
                                            size="sm"
                                            className="gap-2"
                                        >
                                            <Download className="h-4 w-4" />
                                            下载
                                        </Button>
                                    </div>
                                </CardHeader>
                                <CardContent className="p-0">
                                    <div className="relative bg-muted/30 rounded-b-lg overflow-hidden">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                            src={`data:${imageResult.mimeType};base64,${imageResult.imageData}`}
                                            alt="生成结果"
                                            className="max-w-full max-h-[70vh] object-contain mx-auto"
                                        />
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    ) : (
                        <div className="h-full flex flex-col items-center justify-center text-center text-muted-foreground p-6">
                            <div className="w-24 h-24 bg-muted rounded-xl mx-auto mb-4 flex items-center justify-center">
                                <ImageIcon className="w-10 h-10 opacity-20" />
                            </div>
                            <p className="text-sm">输入提示词并点击生成</p>
                            {selectedModel && (
                                <p className="text-xs mt-2 text-muted-foreground">
                                    使用 {selectedModel.name} 进行图像生成
                                </p>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
