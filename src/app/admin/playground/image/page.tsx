"use client";

import { useEffect, useState, useRef } from "react";
import { Loader2, ArrowLeft, Upload, AlertCircle, X, Image as ImageIcon, Plus } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { ModelDefinition } from "../types";
import { Button } from "@/components/ui/Button";

interface ImageCapabilityProps {
    supportsAspectRatio?: boolean;
    supportsResolution?: boolean;
    supportsReferenceImages?: boolean;
    maxReferenceImages?: number;
    defaultAspectRatio?: string;
    supportedAspectRatios?: string[];
}

// Reusable Image Uploader Component (from video playground pattern)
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
                    <div className="relative group aspect-square bg-black/5 rounded overflow-hidden">
                        <Image
                            src={preview}
                            alt={label}
                            fill
                            className="object-contain"
                            unoptimized
                        />
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>Change</Button>
                        </div>
                    </div>
                ) : (
                    <div
                        className="flex flex-col items-center justify-center cursor-pointer py-4"
                        onClick={() => fileInputRef.current?.click()}
                    >
                        <Upload className="h-8 w-8 text-muted-foreground mb-2 opacity-50" />
                        <p className="text-xs text-muted-foreground text-center">Click to upload</p>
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
    const [prompt, setPrompt] = useState("A cyberpunk cityscape with neon lights, realistic, detailed");
    const [negativePrompt, setNegativePrompt] = useState("");
    const [aspectRatio, setAspectRatio] = useState("16:9");
    const [referenceImages, setReferenceImages] = useState<(string | null)[]>([null]);
    const [imageResult, setImageResult] = useState<{ imageData: string; mimeType: string } | null>(null);

    // Get capabilities from selected model
    const caps = (selectedModel?.detailedCapabilities as ImageCapabilityProps) || {};
    const maxRefs = caps.maxReferenceImages || 5;
    const supportedAspectRatios = caps.supportedAspectRatios?.length ? caps.supportedAspectRatios : ["1:1", "16:9", "9:16", "4:3", "3:4"];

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
                setError("Failed to load models");
            } finally {
                setIsLoading(false);
            }
        };

        fetchModels();
    }, []);

    // Reset aspect ratio when model changes
    useEffect(() => {
        if (selectedModel && caps.defaultAspectRatio) {
            setAspectRatio(caps.defaultAspectRatio);
        }
    }, [selectedModel, caps.defaultAspectRatio]);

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

            const res = await fetch("/api/admin/playground/test", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(requestBody),
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || "Generation failed");
            }

            if (data.type === "image" && data.data) {
                setImageResult(data.data);
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : "An error occurred";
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
                    <h1 className="font-semibold text-lg">Image Generator</h1>
                </div>

                <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground mr-2">Model:</span>
                    <select
                        className="h-8 rounded-md border border-input bg-background px-3 text-xs min-w-[200px]"
                        value={selectedModel?.id || ""}
                        onChange={(e) => setSelectedModel(models.find(m => m.id === e.target.value) || null)}
                    >
                        {models.map(m => (
                            <option key={m.id} value={m.id}>{m.name}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Main Content */}
            <div className="flex-1 flex overflow-hidden">
                {/* Left: Controls */}
                <div className="w-[400px] border-r bg-muted/5 flex flex-col overflow-y-auto p-4 gap-6 shrink-0">
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <label className="text-sm font-medium">Prompt</label>
                            <textarea
                                className="w-full min-h-[120px] rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                placeholder="Describe the image you want to generate..."
                                value={prompt}
                                onChange={(e) => setPrompt(e.target.value)}
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium">Negative Prompt</label>
                            <textarea
                                className="w-full min-h-[80px] rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                placeholder="Items to exclude..."
                                value={negativePrompt}
                                onChange={(e) => setNegativePrompt(e.target.value)}
                            />
                        </div>

                        {/* Reference Images - Only show if model supports it */}
                        {caps.supportsReferenceImages && (
                            <div className="space-y-2">
                                <label className="text-sm font-medium flex items-center gap-2">
                                    <ImageIcon className="w-3.5 h-3.5" />
                                    Reference Images
                                    <span className="text-xs text-muted-foreground font-normal">
                                        (max {maxRefs})
                                    </span>
                                </label>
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
                        <div className="space-y-2">
                            <label className="text-sm font-medium">Aspect Ratio</label>
                            <div className="grid grid-cols-3 gap-2">
                                {supportedAspectRatios.map((ratio) => (
                                    <button
                                        key={ratio}
                                        onClick={() => setAspectRatio(ratio)}
                                        className={`px-3 py-2 rounded-md text-xs border transition-colors ${aspectRatio === ratio
                                            ? "bg-primary text-primary-foreground border-primary"
                                            : "bg-background hover:bg-muted"
                                            }`}
                                    >
                                        {ratio}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <Button
                            className="w-full"
                            size="lg"
                            onClick={handleGenerate}
                            disabled={isGenerating || !prompt}
                        >
                            {isGenerating ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Generating...
                                </>
                            ) : (
                                "Generate Image"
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

                {/* Middle: Result */}
                <div className="flex-1 bg-muted/20 flex flex-col items-center justify-center p-8 overflow-hidden relative">
                    {imageResult ? (
                        <div className="relative max-w-full max-h-full shadow-lg rounded-lg overflow-hidden group">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={`data:${imageResult.mimeType};base64,${imageResult.imageData}`}
                                alt="Generated result"
                                className="max-w-full max-h-[80vh] object-contain"
                            />
                            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <Button onClick={downloadImage} variant="secondary">
                                    Download Image
                                </Button>
                            </div>
                        </div>
                    ) : (
                        <div className="text-center text-muted-foreground">
                            <div className="w-24 h-24 bg-muted rounded-xl mx-auto mb-4 flex items-center justify-center">
                                <ImageIcon className="w-10 h-10 opacity-20" />
                            </div>
                            <p>Enter a prompt and click Generate</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
