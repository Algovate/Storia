"use client";

import { useEffect, useState } from "react";
import { Loader2, ArrowLeft, MessageSquare, Send } from "lucide-react";
import Link from "next/link";
import { ModelDefinition } from "../types";
import { DebugPanel } from "../components/DebugPanel";
import { Button } from "@/components/ui/Button";

export default function TextPlaygroundPage() {
    // Shared State
    const [models, setModels] = useState<ModelDefinition[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedModel, setSelectedModel] = useState<ModelDefinition | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [debugData, setDebugData] = useState<{ request: unknown; response: unknown } | null>(null);

    // Text Specific State
    const [prompt, setPrompt] = useState("Explain the concept of quantum computing to a 5-year-old.");
    const [temperature, setTemperature] = useState(0.7);
    const [maxTokens, setMaxTokens] = useState(1024);
    const [textResult, setTextResult] = useState<string | null>(null);

    useEffect(() => {
        const fetchModels = async () => {
            try {
                const res = await fetch("/api/models?admin=true&capabilities=true");
                const data = await res.json();
                const textModels = data.models.filter((m: ModelDefinition) =>
                    m.type === "text" && m.enabled
                );
                setModels(textModels);
                if (textModels.length > 0) {
                    setSelectedModel(textModels[0]);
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

    // Update defaults
    useEffect(() => {
        if (selectedModel?.detailedCapabilities) {
            const caps = selectedModel.detailedCapabilities;
            if (typeof caps.defaultTemperature === 'number') {
                setTemperature(caps.defaultTemperature);
            }
            if (typeof caps.maxOutputTokens === 'number') {
                setMaxTokens(Math.min(caps.maxOutputTokens, 4096));
            }
        }
    }, [selectedModel]);

    const handleGenerate = async () => {
        if (!selectedModel) return;

        setIsGenerating(true);
        setError(null);
        setDebugData(null);
        setTextResult(null);

        try {
            const requestBody = {
                modelId: selectedModel.id,
                modelType: selectedModel.type,
                prompt,
                temperature,
                maxTokens,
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

            if (data.type === "text" && data.data) {
                setTextResult(data.data.text);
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
                    <h1 className="font-semibold text-lg">LLM / Text Generator</h1>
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
                            <label className="text-sm font-medium">System / User Prompt</label>
                            <textarea
                                className="w-full min-h-[200px] rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring font-mono"
                                placeholder="Enter prompt..."
                                value={prompt}
                                onChange={(e) => setPrompt(e.target.value)}
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label className="text-sm font-medium">Temperature</label>
                                <input
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    max="2"
                                    className="w-full h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                                    value={temperature}
                                    onChange={(e) => setTemperature(parseFloat(e.target.value))}
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-medium">Max Tokens</label>
                                <input
                                    type="number"
                                    step="1"
                                    min="1"
                                    className="w-full h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                                    value={maxTokens}
                                    onChange={(e) => setMaxTokens(parseInt(e.target.value))}
                                />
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
                                <>
                                    <Send className="mr-2 h-4 w-4" />
                                    Send Request
                                </>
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
                <div className="flex-1 bg-muted/20 flex flex-col p-6 overflow-hidden relative">
                    {textResult ? (
                        <div className="bg-card border rounded-lg p-6 shadow-sm overflow-y-auto h-full text-base leading-relaxed whitespace-pre-wrap font-sans">
                            {textResult}
                        </div>
                    ) : (
                        <div className="h-full flex flex-col items-center justify-center text-center text-muted-foreground">
                            <div className="w-24 h-24 bg-muted rounded-xl mx-auto mb-4 flex items-center justify-center">
                                <MessageSquare className="w-10 h-10 opacity-20" />
                            </div>
                            <p>Response will appear here</p>
                        </div>
                    )}
                </div>

                {/* Right: Debug */}
                {debugData && (
                    <div className="w-[300px] border-l bg-background shrink-0">
                        <DebugPanel debugData={debugData} />
                    </div>
                )}
            </div>
        </div>
    );
}
