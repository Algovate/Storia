"use client";

import { useEffect, useState } from "react";
import { Loader2, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { ModelDefinition } from "../types";
import { DebugPanel } from "../components/DebugPanel";
import { Button } from "@/components/ui/Button";
import Image from "next/image";

export default function ImagePlaygroundPage() {
    // Shared State
    const [models, setModels] = useState<ModelDefinition[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedModel, setSelectedModel] = useState<ModelDefinition | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [debugData, setDebugData] = useState<{ request: unknown; response: unknown } | null>(null);

    // Image Specific State
    const [prompt, setPrompt] = useState("A cyberpunk cityscape with neon lights, realistic, detailed");
    const [negativePrompt, setNegativePrompt] = useState("");
    const [aspectRatio, setAspectRatio] = useState("16:9");
    const [imageResult, setImageResult] = useState<{ imageData: string; mimeType: string } | null>(null);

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

    const handleGenerate = async () => {
        if (!selectedModel) return;

        setIsGenerating(true);
        setError(null);
        setDebugData(null);
        setImageResult(null);

        try {
            const requestBody = {
                modelId: selectedModel.id,
                modelType: selectedModel.type,
                prompt,
                negativePrompt,
                aspectRatio,
            };

            const res = await fetch("/api/admin/playground/test", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(requestBody),
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || "Generation failed");
            }

            if (data.debug) {
                setDebugData(data.debug);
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

                        <div className="space-y-2">
                            <label className="text-sm font-medium">Aspect Ratio</label>
                            <div className="grid grid-cols-3 gap-2">
                                {["1:1", "16:9", "9:16", "4:3", "3:4"].map((ratio) => (
                                    <button
                                        key={ratio}
                                        onClick={() => setAspectRatio(ratio)}
                                        className={`px-3 py-2 rounded-md text-xs border ${aspectRatio === ratio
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
                            <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm">
                                {error}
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

                {/* Right: Debug (Collapsible/Overlay could be better but let's stick to column for now) */}
                {/* Actually, let's put debug in a bottom panel or tab if we want to save space, 
                     but for consistency with previous playground, let's keep a column or make it toggleable 
                     For now, I'll make it a right column but maybe narrower 
                  */}
                {debugData && (
                    <div className="w-[300px] border-l bg-background shrink-0">
                        <DebugPanel debugData={debugData} />
                    </div>
                )}
            </div>
        </div>
    );
}

function ImageIcon({ className }: { className?: string }) {
    return (
        <svg className={className} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Zm10.5-11.25h.008v.008h-.008V8.25Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" />
        </svg>
    );
}
