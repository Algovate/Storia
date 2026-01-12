"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ModelDefinition } from "./types";
import { PlaygroundHeader } from "./components/PlaygroundHeader";
import { ControlPanel } from "./components/ControlPanel";
import { ResultsPanel } from "./components/ResultsPanel";
import { DebugPanel } from "./components/DebugPanel";

export default function ModelPlaygroundPage() {
    const [models, setModels] = useState<ModelDefinition[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedModel, setSelectedModel] = useState<ModelDefinition | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Image generation state
    const [imagePrompt, setImagePrompt] = useState("A beautiful landscape with mountains and a lake at sunset");
    const [aspectRatio, setAspectRatio] = useState("1:1");
    const [imageResult, setImageResult] = useState<{ imageData: string; mimeType: string } | null>(null);

    // Text generation state
    const [textPrompt, setTextPrompt] = useState("Write a short story about a robot learning to paint.");
    const [temperature, setTemperature] = useState(0.7);
    const [maxTokens, setMaxTokens] = useState(1024);
    const [textResult, setTextResult] = useState<string | null>(null);

    // TTS state
    const [ttsText, setTtsText] = useState("你好，这是一个语音合成测试。");
    const [voiceId, setVoiceId] = useState("vc_cancan");
    const [audioResult, setAudioResult] = useState<{ audioData: string; mimeType: string } | null>(null);

    // Debug state
    const [debugData, setDebugData] = useState<{ request: unknown; response: unknown } | null>(null);

    // Sidebar collapse state
    const [isControlsCollapsed, setIsControlsCollapsed] = useState(false);

    const fetchModels = async () => {
        setIsLoading(true);
        try {
            const res = await fetch("/api/models?admin=true&capabilities=true");
            const data = await res.json();
            setModels(data.models.filter((m: ModelDefinition) => m.enabled));
        } catch (error) {
            console.error("Failed to fetch models:", error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchModels();
    }, []);

    // Effect to update defaults when model changes
    useEffect(() => {
        if (selectedModel?.type === "text" && selectedModel.detailedCapabilities) {
            const caps = selectedModel.detailedCapabilities;

            if (typeof caps.defaultTemperature === 'number') {
                setTemperature(caps.defaultTemperature);
            }

            if (typeof caps.maxOutputTokens === 'number') {
                setMaxTokens(Math.min(caps.maxOutputTokens, 8192));
            }
        }
    }, [selectedModel]);

    const handleModelChange = (modelId: string) => {
        const model = models.find(m => m.id === modelId);
        setSelectedModel(model || null);
        setImageResult(null);
        setTextResult(null);
        setAudioResult(null);
        setError(null);
        setDebugData(null);
    };

    const handleTest = async () => {
        if (!selectedModel) {
            setError("Please select a model");
            return;
        }

        setIsGenerating(true);
        setError(null);

        try {
            const requestBody: {
                modelId: string;
                modelType: string;
                prompt?: string;
                aspectRatio?: string;
                temperature?: number;
                maxTokens?: number;
                text?: string;
                voiceId?: string;
            } = {
                modelId: selectedModel.id,
                modelType: selectedModel.type,
            };

            switch (selectedModel.type) {
                case "image":
                    requestBody.prompt = imagePrompt;
                    requestBody.aspectRatio = aspectRatio;
                    break;
                case "text":
                    requestBody.prompt = textPrompt;
                    requestBody.temperature = temperature;
                    requestBody.maxTokens = maxTokens;
                    break;
                case "tts":
                    requestBody.text = ttsText;
                    requestBody.voiceId = voiceId;
                    break;
                default:
                    setError(`Unsupported model type: ${selectedModel.type}`);
                    setIsGenerating(false);
                    return;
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

            if (data.debug) {
                setDebugData(data.debug);
            }

            if (data.type === "image") {
                setImageResult(data.data);
            } else if (data.type === "text") {
                setTextResult(data.data.text);
            } else if (data.type === "tts") {
                setAudioResult(data.data);
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : "An error occurred";
            setError(errorMessage);
            console.error("Test error:", error);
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
        <div className="h-screen flex flex-col bg-background overflow-hidden">
            <PlaygroundHeader
                models={models}
                selectedModel={selectedModel}
                onModelChange={handleModelChange}
                isControlsCollapsed={isControlsCollapsed}
                onToggleControls={() => setIsControlsCollapsed(!isControlsCollapsed)}
            />

            {/* Main Content - Three Column Layout */}
            <div className="flex-1 overflow-hidden">
                <div className="h-full px-4 py-3">
                    <div className={`grid gap-3 h-full ${isControlsCollapsed ? 'grid-cols-12' : 'grid-cols-12'}`}>
                        {/* Left: Controls (30%) - Collapsible */}
                        {!isControlsCollapsed && (
                            <div className="col-span-4 transition-all duration-300">
                                <ControlPanel
                                    selectedModel={selectedModel}
                                    isGenerating={isGenerating}
                                    error={error}
                                    imagePrompt={imagePrompt}
                                    setImagePrompt={setImagePrompt}
                                    aspectRatio={aspectRatio}
                                    setAspectRatio={setAspectRatio}
                                    textPrompt={textPrompt}
                                    setTextPrompt={setTextPrompt}
                                    temperature={temperature}
                                    setTemperature={setTemperature}
                                    maxTokens={maxTokens}
                                    setMaxTokens={setMaxTokens}
                                    ttsText={ttsText}
                                    setTtsText={setTtsText}
                                    voiceId={voiceId}
                                    setVoiceId={setVoiceId}
                                    onGenerate={handleTest}
                                />
                            </div>
                        )}

                        {/* Toggle Button (when collapsed) */}
                        {isControlsCollapsed && (
                            <div className="col-span-1 flex items-start pt-2">
                                <button
                                    onClick={() => setIsControlsCollapsed(false)}
                                    className="h-8 w-8 rounded-md border border-input bg-background hover:bg-accent hover:text-accent-foreground flex items-center justify-center"
                                    title="展开控制面板"
                                >
                                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                    </svg>
                                </button>
                            </div>
                        )}

                        {/* Middle: Results */}
                        <div className={isControlsCollapsed ? 'col-span-7' : 'col-span-5'}>
                            <ResultsPanel
                                selectedModel={selectedModel}
                                imageResult={imageResult}
                                textResult={textResult}
                                audioResult={audioResult}
                                onDownloadImage={downloadImage}
                                onDownloadAudio={downloadAudio}
                            />
                        </div>

                        {/* Right: Debug */}
                        <div className={isControlsCollapsed ? 'col-span-4' : 'col-span-3'}>
                            <DebugPanel debugData={debugData} />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
