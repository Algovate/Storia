"use client";

import { useEffect, useState } from "react";
import { Loader2, ArrowLeft, Mic, Play } from "lucide-react";
import Link from "next/link";
import { ModelDefinition } from "../types";
import { DebugPanel } from "../components/DebugPanel";
import { Button } from "@/components/ui/Button";

export default function TtsPlaygroundPage() {
    // Shared State
    const [models, setModels] = useState<ModelDefinition[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedModel, setSelectedModel] = useState<ModelDefinition | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [debugData, setDebugData] = useState<{ request: unknown; response: unknown } | null>(null);

    // TTS Specific State
    const [text, setText] = useState("Hello, this is a test of the text to speech capabilities.");
    const [voiceId, setVoiceId] = useState("vc_cancan");
    const [audioResult, setAudioResult] = useState<{ audioData: string; mimeType: string } | null>(null);

    // Mock voices list (ideally fetched from API)
    const voices = [
        { id: "vc_cancan", name: "Cancan (Default)" },
        { id: "en_us_1", name: "English Male 1" },
        { id: "en_us_2", name: "English Female 1" },
        // Add more based on provider
    ];

    useEffect(() => {
        const fetchModels = async () => {
            try {
                const res = await fetch("/api/models?admin=true&capabilities=true");
                const data = await res.json();
                const ttsModels = data.models.filter((m: ModelDefinition) =>
                    m.type === "tts" && m.enabled
                );
                setModels(ttsModels);
                if (ttsModels.length > 0) {
                    setSelectedModel(ttsModels[0]);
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
        setAudioResult(null);

        try {
            const requestBody = {
                modelId: selectedModel.id,
                modelType: selectedModel.type,
                text,
                voiceId,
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

            if (data.type === "tts" && data.data) {
                setAudioResult(data.data);
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : "An error occurred";
            setError(errorMessage);
        } finally {
            setIsGenerating(false);
        }
    };

    const downloadAudio = () => {
        if (!audioResult) return;
        const link = document.createElement("a");
        link.href = `data:${audioResult.mimeType};base64,${audioResult.audioData}`;
        link.download = `generated-audio.${audioResult.mimeType.split("/")[1]}`;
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
                    <h1 className="font-semibold text-lg">Text to Speech</h1>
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
                            <label className="text-sm font-medium">Text</label>
                            <textarea
                                className="w-full min-h-[120px] rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                placeholder="Enter text to speak..."
                                value={text}
                                onChange={(e) => setText(e.target.value)}
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium">Voice ID</label>
                            <input
                                type="text"
                                className="w-full h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                placeholder="Voice ID (e.g. vc_cancan)"
                                value={voiceId}
                                onChange={(e) => setVoiceId(e.target.value)}
                            />
                            {/* In a real implementation, we would use a dropdown from retrieved voices */}
                        </div>

                        <Button
                            className="w-full"
                            size="lg"
                            onClick={handleGenerate}
                            disabled={isGenerating || !text}
                        >
                            {isGenerating ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Synthesizing...
                                </>
                            ) : (
                                "Generate Audio"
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
                    {audioResult ? (
                        <div className="w-full max-w-md bg-card p-6 rounded-xl shadow-lg border space-y-4 animate-in fade-in zoom-in-95 duration-200">
                            <div className="flex items-center justify-center h-24 bg-muted rounded-lg mb-4 text-primary">
                                <Mic className="w-10 h-10" />
                            </div>

                            <audio
                                controls
                                className="w-full"
                                src={`data:${audioResult.mimeType};base64,${audioResult.audioData}`}
                            />

                            <div className="pt-2 flex justify-end">
                                <Button variant="outline" size="sm" onClick={downloadAudio}>
                                    Download
                                </Button>
                            </div>
                        </div>
                    ) : (
                        <div className="text-center text-muted-foreground">
                            <div className="w-24 h-24 bg-muted rounded-xl mx-auto mb-4 flex items-center justify-center">
                                <Mic className="w-10 h-10 opacity-20" />
                            </div>
                            <p>Enter text and click Generate</p>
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
