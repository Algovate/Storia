"use client";

import { useEffect, useState, useRef } from "react";
import { Loader2, ArrowLeft, Video, Upload, AlertCircle, X, Music, Clock, Monitor, Maximize2 } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { ModelDefinition } from "../types";
import { Button } from "@/components/ui/Button";

interface CapabilityProps {
    supportsStartFrame?: boolean;
    supportsEndFrame?: boolean;
    supportsCharacterRef?: boolean;
    supportsAudio?: boolean;
    minDuration?: number;
    maxDuration?: number;
    supportedDurations?: number[];
    supportedAspectRatios?: string[];
    resolutions?: string[];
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

export default function VideoPlaygroundPage() {
    // Shared State
    const [models, setModels] = useState<ModelDefinition[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedModel, setSelectedModel] = useState<ModelDefinition | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Video Specific State
    const [prompt, setPrompt] = useState("A cinematic drone shot of a futuristic city illuminated by neon lights");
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
    const supportedAspectRatios = caps.supportedAspectRatios?.length ? caps.supportedAspectRatios : ["16:9", "9:16", "1:1"];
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
                setError("Failed to load models");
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
                throw new Error(data.error || "Generation failed");
            }

            if (data.type === "video" && data.data) {
                setVideoResult(data.data);
            } else {
                console.log("Response:", data);
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : "An error occurred";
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
                    <h1 className="font-semibold text-lg">Video Generator</h1>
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
                <div className="w-[400px] border-r bg-muted/5 flex flex-col overflow-y-auto p-4 gap-6 shrink-0 z-10">
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <label className="text-sm font-medium">Text Prompt</label>
                            <textarea
                                className="w-full min-h-[120px] rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                placeholder="Describe the video..."
                                value={prompt}
                                onChange={(e) => setPrompt(e.target.value)}
                            />
                        </div>

                        {/* Model Specific Controls */}
                        {caps.supportsStartFrame && (
                            <ImageUploader
                                label="Start Frame (Keyframe)"
                                value={startFrame}
                                onChange={setStartFrame}
                                onDelete={() => setStartFrame(null)}
                            />
                        )}

                        {caps.supportsEndFrame && (
                            <ImageUploader
                                label="End Frame"
                                value={endFrame}
                                onChange={setEndFrame}
                                onDelete={() => setEndFrame(null)}
                            />
                        )}

                        {caps.supportsCharacterRef && (
                            <ImageUploader
                                label="Character Reference"
                                value={characterRef}
                                onChange={setCharacterRef}
                                onDelete={() => setCharacterRef(null)}
                            />
                        )}

                        {/* Aspect Ratio Selector */}
                        <div className="space-y-2">
                            <label className="text-sm font-medium flex items-center gap-2">
                                <Maximize2 className="w-3.5 h-3.5" /> Aspect Ratio
                            </label>
                            <div className="flex flex-wrap gap-2">
                                {supportedAspectRatios.map((ratio) => (
                                    <button
                                        key={ratio}
                                        onClick={() => setAspectRatio(ratio)}
                                        className={`px-3 py-1.5 rounded-md text-xs border transition-colors ${aspectRatio === ratio
                                            ? "bg-primary text-primary-foreground border-primary"
                                            : "bg-background hover:bg-muted"
                                            }`}
                                    >
                                        {ratio}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Resolution Selector - Only show if multiple resolutions */}
                        {resolutions.length > 1 && (
                            <div className="space-y-2">
                                <label className="text-sm font-medium flex items-center gap-2">
                                    <Monitor className="w-3.5 h-3.5" /> Resolution
                                </label>
                                <div className="flex flex-wrap gap-2">
                                    {resolutions.map((res) => (
                                        <button
                                            key={res}
                                            onClick={() => setResolution(res)}
                                            className={`px-3 py-1.5 rounded-md text-xs border transition-colors ${resolution === res
                                                ? "bg-primary text-primary-foreground border-primary"
                                                : "bg-background hover:bg-muted"
                                                }`}
                                        >
                                            {res}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Duration Selector */}
                        <div className="space-y-2">
                            <label className="text-sm font-medium flex items-center gap-2">
                                <Clock className="w-3.5 h-3.5" /> Duration
                            </label>
                            {caps.supportedDurations ? (
                                <div className="flex flex-wrap gap-2">
                                    {caps.supportedDurations.map((d) => (
                                        <button
                                            key={d}
                                            onClick={() => setDuration(d)}
                                            className={`px-3 py-1.5 rounded-md text-xs border transition-colors ${duration === d
                                                ? "bg-primary text-primary-foreground border-primary"
                                                : "bg-background hover:bg-muted"
                                                }`}
                                        >
                                            {d}s
                                        </button>
                                    ))}
                                </div>
                            ) : (
                                <input
                                    type="number"
                                    min={caps.minDuration || 1}
                                    max={caps.maxDuration || 10}
                                    value={duration}
                                    onChange={(e) => setDuration(Number(e.target.value))}
                                    className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                                />
                            )}
                        </div>

                        {caps.supportsAudio && (
                            <div className="flex items-center gap-2 border p-3 rounded-md">
                                <input
                                    type="checkbox"
                                    id="audio-check"
                                    checked={withAudio}
                                    onChange={(e) => setWithAudio(e.target.checked)}
                                    className="h-4 w-4"
                                />
                                <label htmlFor="audio-check" className="text-sm cursor-pointer select-none flex items-center gap-2">
                                    <Music className="w-4 h-4 text-muted-foreground" /> Generate Audio
                                </label>
                            </div>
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
                                    Generating...
                                </>
                            ) : (
                                "Generate Video"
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
                    {videoResult ? (
                        <div className="flex flex-col items-center gap-4 max-w-full">
                            {videoResult.videoData ? (
                                <div className="relative max-w-full max-h-[80vh] shadow-lg rounded-lg overflow-hidden group border bg-black">
                                    {videoResult.videoData.startsWith('http') ? (
                                        <video
                                            controls
                                            loop
                                            autoPlay
                                            className="max-w-full max-h-[80vh]"
                                            src={videoResult.videoData}
                                        />
                                    ) : (
                                        <video
                                            controls
                                            loop
                                            autoPlay
                                            className="max-w-full max-h-[80vh]"
                                            src={`data:${videoResult.mimeType || 'video/mp4'};base64,${videoResult.videoData}`}
                                        />
                                    )}
                                </div>
                            ) : videoResult.taskId ? (
                                <div className="text-center p-8 bg-card border rounded-xl shadow-sm">
                                    <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-primary" />
                                    <h3 className="font-semibold">Generation Queued</h3>
                                    <p className="text-sm text-muted-foreground mt-2">Task ID: {videoResult.taskId}</p>
                                    <p className="text-xs text-muted-foreground mt-4">This usually takes 2-5 minutes.</p>
                                    <Button variant="outline" size="sm" className="mt-4" onClick={() => setVideoResult(null)}>Clear</Button>
                                </div>
                            ) : null}
                        </div>
                    ) : (
                        <div className="text-center text-muted-foreground">
                            <div className="w-24 h-24 bg-muted rounded-xl mx-auto mb-4 flex items-center justify-center">
                                <Video className="w-10 h-10 opacity-20" />
                            </div>
                            <p>Enter a prompt and click Generate</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
