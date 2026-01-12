"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Slider } from "@/components/ui/slider";
import { Loader2, Play, Download, AlertCircle } from "lucide-react";

interface ModelDefinition {
    id: string;
    name: string;
    provider: string;
    type: "image" | "video" | "tts" | "text" | "image_edit";
    description?: string;
    enabled: boolean;
    detailedCapabilities?: Record<string, any>;
}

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

    const fetchModels = async () => {
        setIsLoading(true);
        try {
            // Fetch models with capabilities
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

            // Set Temperature
            if (typeof caps.defaultTemperature === 'number') {
                setTemperature(caps.defaultTemperature);
            }

            // Set Max Tokens
            if (typeof caps.maxOutputTokens === 'number') {
                // If the model supports very large context, default to something reasonable but high
                // e.g. if max is 8192, default to 8192. 
                setMaxTokens(Math.min(caps.maxOutputTokens, 8192));
            }
        }
    }, [selectedModel]);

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

    const getFilteredModels = (type: string) => {
        return models.filter(m => m.type === type);
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center p-12">
                <Loader2 className="h-8 w-8 animate-spin" />
            </div>
        );
    }

    return (
        <div className="container mx-auto py-6 space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Model Playground</h1>
                    <p className="text-muted-foreground text-sm mt-1">
                        Test and experiment with different AI models
                    </p>
                </div>
            </div>

            <Tabs defaultValue="image" className="space-y-4">
                <TabsList>
                    <TabsTrigger value="image">Image Generation</TabsTrigger>
                    <TabsTrigger value="text">Text Generation</TabsTrigger>
                    <TabsTrigger value="tts">Text-to-Speech</TabsTrigger>
                </TabsList>

                {/* Image Generation Tab */}
                <TabsContent value="image" className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Image Generation</CardTitle>
                            <CardDescription>Generate images using AI models</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="space-y-2">
                                <label className="text-sm font-medium">Model</label>
                                <select
                                    className="w-full h-10 rounded-lg border border-input bg-background px-3 text-sm"
                                    value={selectedModel?.id || ""}
                                    onChange={(e) => {
                                        const model = models.find(m => m.id === e.target.value);
                                        setSelectedModel(model || null);
                                        setImageResult(null);
                                    }}
                                >
                                    <option value="">Select a model</option>
                                    {getFilteredModels("image").map(model => (
                                        <option key={model.id} value={model.id}>
                                            {model.name} ({model.provider})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm font-medium">Prompt</label>
                                <Textarea
                                    value={imagePrompt}
                                    onChange={(e) => setImagePrompt(e.target.value)}
                                    placeholder="Enter your image generation prompt..."
                                    rows={4}
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm font-medium">Aspect Ratio</label>
                                <select
                                    className="w-full h-10 rounded-lg border border-input bg-background px-3 text-sm"
                                    value={aspectRatio}
                                    onChange={(e) => setAspectRatio(e.target.value)}
                                >
                                    <option value="1:1">1:1 (Square)</option>
                                    <option value="16:9">16:9 (Landscape)</option>
                                    <option value="9:16">9:16 (Portrait)</option>
                                    <option value="4:3">4:3</option>
                                    <option value="3:4">3:4</option>
                                </select>
                            </div>

                            <Button
                                onClick={handleTest}
                                disabled={!selectedModel || isGenerating || selectedModel.type !== "image"}
                                className="w-full"
                            >
                                {isGenerating ? (
                                    <>
                                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                        Generating...
                                    </>
                                ) : (
                                    <>
                                        <Play className="h-4 w-4 mr-2" />
                                        Generate Image
                                    </>
                                )}
                            </Button>

                            {error && (
                                <div className="flex items-center gap-2 p-3 bg-destructive/10 text-destructive rounded-lg text-sm">
                                    <AlertCircle className="h-4 w-4" />
                                    {error}
                                </div>
                            )}

                            {imageResult && (
                                <Card>
                                    <CardHeader className="pb-3">
                                        <div className="flex justify-between items-center">
                                            <CardTitle className="text-base">Generated Image</CardTitle>
                                            <Button variant="outline" size="sm" onClick={downloadImage}>
                                                <Download className="h-4 w-4 mr-2" />
                                                Download
                                            </Button>
                                        </div>
                                    </CardHeader>
                                    <CardContent>
                                        <img
                                            src={`data:${imageResult.mimeType};base64,${imageResult.imageData}`}
                                            alt="Generated"
                                            className="w-full rounded-lg border"
                                        />
                                    </CardContent>
                                </Card>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* Text Generation Tab */}
                <TabsContent value="text" className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Text Generation</CardTitle>
                            <CardDescription>Generate text using LLM models</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="space-y-2">
                                <label className="text-sm font-medium">Model</label>
                                <select
                                    className="w-full h-10 rounded-lg border border-input bg-background px-3 text-sm"
                                    value={selectedModel?.id || ""}
                                    onChange={(e) => {
                                        const model = models.find(m => m.id === e.target.value);
                                        setSelectedModel(model || null);
                                        setTextResult(null);
                                    }}
                                >
                                    <option value="">Select a model</option>
                                    {getFilteredModels("text").map(model => (
                                        <option key={model.id} value={model.id}>
                                            {model.name} ({model.provider})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm font-medium">Prompt</label>
                                <Textarea
                                    value={textPrompt}
                                    onChange={(e) => setTextPrompt(e.target.value)}
                                    placeholder="Enter your text generation prompt..."
                                    rows={4}
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-8">
                                {/* Temperature */}
                                <div className="space-y-4">
                                    <div className="flex justify-between items-center">
                                        <label className="text-sm font-medium">Temperature</label>
                                        <span className="text-xs text-muted-foreground w-12 text-right">{temperature}</span>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <Slider
                                            defaultValue={[temperature]}
                                            max={2}
                                            step={0.1}
                                            value={[temperature]}
                                            onValueChange={(val) => setTemperature(val[0])}
                                            className="flex-1"
                                        />
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        Higher values make output more random, lower values more deterministic.
                                    </p>
                                </div>

                                {/* Max Tokens */}
                                <div className="space-y-4">
                                    <div className="flex justify-between items-center">
                                        <label className="text-sm font-medium">Max Tokens</label>
                                        <div className="flex items-center gap-2">
                                            <Input
                                                type="number"
                                                className="h-6 w-20 text-xs text-right"
                                                value={maxTokens}
                                                onChange={(e) => setMaxTokens(parseInt(e.target.value) || 0)}
                                            />
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <Slider
                                            defaultValue={[maxTokens]}
                                            max={selectedModel?.detailedCapabilities?.maxOutputTokens || 8192}
                                            step={1}
                                            min={1}
                                            value={[maxTokens]}
                                            onValueChange={(val) => setMaxTokens(val[0])}
                                            className="flex-1"
                                        />
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        Max output limit. Model max: {selectedModel?.detailedCapabilities?.maxOutputTokens || 8192}
                                    </p>
                                </div>
                            </div>

                            <Button
                                onClick={handleTest}
                                disabled={!selectedModel || isGenerating || selectedModel.type !== "text"}
                                className="w-full"
                            >
                                {isGenerating ? (
                                    <>
                                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                        Generating...
                                    </>
                                ) : (
                                    <>
                                        <Play className="h-4 w-4 mr-2" />
                                        Generate Text
                                    </>
                                )}
                            </Button>

                            {error && (
                                <div className="flex items-center gap-2 p-3 bg-destructive/10 text-destructive rounded-lg text-sm">
                                    <AlertCircle className="h-4 w-4" />
                                    {error}
                                </div>
                            )}

                            {textResult && (
                                <Card>
                                    <CardHeader>
                                        <CardTitle className="text-base">Generated Text</CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="prose prose-sm max-w-none">
                                            <p className="whitespace-pre-wrap">{textResult}</p>
                                        </div>
                                    </CardContent>
                                </Card>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* TTS Tab */}
                <TabsContent value="tts" className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Text-to-Speech</CardTitle>
                            <CardDescription>Generate speech from text using TTS models</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="space-y-2">
                                <label className="text-sm font-medium">Model</label>
                                <select
                                    className="w-full h-10 rounded-lg border border-input bg-background px-3 text-sm"
                                    value={selectedModel?.id || ""}
                                    onChange={(e) => {
                                        const model = models.find(m => m.id === e.target.value);
                                        setSelectedModel(model || null);
                                        setAudioResult(null);
                                    }}
                                >
                                    <option value="">Select a model</option>
                                    {getFilteredModels("tts").map(model => (
                                        <option key={model.id} value={model.id}>
                                            {model.name} ({model.provider})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm font-medium">Text</label>
                                <Textarea
                                    value={ttsText}
                                    onChange={(e) => setTtsText(e.target.value)}
                                    placeholder="Enter text to convert to speech..."
                                    rows={4}
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm font-medium">Voice ID</label>
                                <Input
                                    value={voiceId}
                                    onChange={(e) => setVoiceId(e.target.value)}
                                    placeholder="e.g., vc_cancan, Puck, Charon"
                                />
                                <p className="text-xs text-muted-foreground">
                                    For Volcengine: vc_cancan, vc_wennuanahu, etc. | For Google: Puck, Charon, Kore, etc.
                                </p>
                            </div>

                            <Button
                                onClick={handleTest}
                                disabled={!selectedModel || isGenerating || selectedModel.type !== "tts"}
                                className="w-full"
                            >
                                {isGenerating ? (
                                    <>
                                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                        Generating...
                                    </>
                                ) : (
                                    <>
                                        <Play className="h-4 w-4 mr-2" />
                                        Generate Speech
                                    </>
                                )}
                            </Button>

                            {error && (
                                <div className="flex items-center gap-2 p-3 bg-destructive/10 text-destructive rounded-lg text-sm">
                                    <AlertCircle className="h-4 w-4" />
                                    {error}
                                </div>
                            )}

                            {audioResult && (
                                <Card>
                                    <CardHeader className="pb-3">
                                        <div className="flex justify-between items-center">
                                            <CardTitle className="text-base">Generated Audio</CardTitle>
                                            <Button variant="outline" size="sm" onClick={downloadAudio}>
                                                <Download className="h-4 w-4 mr-2" />
                                                Download
                                            </Button>
                                        </div>
                                    </CardHeader>
                                    <CardContent>
                                        <audio
                                            controls
                                            className="w-full"
                                            src={`data:${audioResult.mimeType};base64,${audioResult.audioData}`}
                                        />
                                    </CardContent>
                                </Card>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}
