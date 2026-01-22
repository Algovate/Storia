"use client";

import { useEffect, useState } from "react";
import { Loader2, ArrowLeft, Mic, Info, CheckCircle2, Download, Volume2, Zap, AlertCircle } from "lucide-react";
import Link from "next/link";
import type { ModelDefinition } from "../types";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CompactSelect } from "@/components/ui/CompactSelect";
import { ChipSelector } from "@/components/ui/ChipSelector";

interface TTSCapabilities {
    maxTextLength?: number;
    supportedLanguages?: string[];
    supportedFormats?: string[];
    defaultFormat?: string;
    supportsStreaming?: boolean;
    supportsVoiceCloning?: boolean;
    maxVoices?: number;
    defaultSampleRate?: number;
    lowLatency?: boolean;
    controllableParameters?: string[];
}

export default function TtsPlaygroundPage() {
    // 公共状态
    const [models, setModels] = useState<ModelDefinition[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedModel, setSelectedModel] = useState<ModelDefinition | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // 语音合成状态
    const [text, setText] = useState("你好，这是一次文本转语音能力测试。");
    const [voiceId, setVoiceId] = useState("vc_cancan");
    const [format, setFormat] = useState<string>("");
    const [language, setLanguage] = useState<string>("");
    const [audioResult, setAudioResult] = useState<{ audioData: string; mimeType: string } | null>(null);

    // 获取模型能力
    const capabilities = (selectedModel?.detailedCapabilities as TTSCapabilities) || {};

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
                setError("加载模型失败");
            } finally {
                setIsLoading(false);
            }
        };

        fetchModels();
    }, []);

    // 重置参数当模型改变时
    useEffect(() => {
        if (selectedModel && capabilities) {
            if (capabilities.defaultFormat) {
                setFormat(capabilities.defaultFormat);
            } else if (capabilities.supportedFormats && capabilities.supportedFormats.length > 0) {
                setFormat(capabilities.supportedFormats[0]);
            }
            if (capabilities.supportedLanguages && capabilities.supportedLanguages.length > 0) {
                setLanguage(capabilities.supportedLanguages[0]);
            }
        }
    }, [selectedModel, capabilities]);

    const handleGenerate = async () => {
        if (!selectedModel) return;

        setIsGenerating(true);
        setError(null);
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
                throw new Error(data.error || "生成失败");
            }

            if (data.type === "tts" && data.data) {
                setAudioResult(data.data);
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : "发生错误";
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

    const formatTextLength = (length?: number) => {
        if (!length) return "未知";
        if (length >= 1000) return `${(length / 1000).toFixed(0)}K`;
        return length.toString();
    };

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
                    <h1 className="font-semibold text-lg">模型试验场 / 文本转语音</h1>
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
                                    {capabilities.maxTextLength && (
                                        <div className="flex items-center gap-1.5">
                                            <Info className="h-3 w-3 text-muted-foreground" />
                                            <span className="text-muted-foreground">最大长度:</span>
                                            <span className="font-medium">{formatTextLength(capabilities.maxTextLength)}</span>
                                        </div>
                                    )}
                                    {capabilities.defaultSampleRate && (
                                        <div className="flex items-center gap-1.5">
                                            <Volume2 className="h-3 w-3 text-muted-foreground" />
                                            <span className="text-muted-foreground">采样率:</span>
                                            <span className="font-medium">{capabilities.defaultSampleRate}Hz</span>
                                        </div>
                                    )}
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {capabilities.supportsStreaming && (
                                        <span className="inline-flex items-center gap-1 text-[10px] bg-blue-500/10 text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded">
                                            <Zap className="h-3 w-3" />
                                            流式输出
                                        </span>
                                    )}
                                    {capabilities.supportsVoiceCloning && (
                                        <span className="inline-flex items-center gap-1 text-[10px] bg-purple-500/10 text-purple-600 dark:text-purple-400 px-2 py-0.5 rounded">
                                            <CheckCircle2 className="h-3 w-3" />
                                            音色克隆
                                        </span>
                                    )}
                                    {capabilities.lowLatency && (
                                        <span className="inline-flex items-center gap-1 text-[10px] bg-green-500/10 text-green-600 dark:text-green-400 px-2 py-0.5 rounded">
                                            <Zap className="h-3 w-3" />
                                            低延迟
                                        </span>
                                    )}
                                    {capabilities.maxVoices && (
                                        <span className="inline-flex items-center gap-1 text-[10px] bg-orange-500/10 text-orange-600 dark:text-orange-400 px-2 py-0.5 rounded">
                                            <Mic className="h-3 w-3" />
                                            {capabilities.maxVoices} 音色
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="p-4 space-y-4">
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <label className="text-sm font-medium">文本</label>
                                {capabilities.maxTextLength && (
                                    <span className="text-xs text-muted-foreground">
                                        {text.length} / {formatTextLength(capabilities.maxTextLength)}
                                    </span>
                                )}
                            </div>
                            <textarea
                                className="w-full min-h-[120px] rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none"
                                placeholder="输入要朗读的文本..."
                                value={text}
                                onChange={(e) => {
                                    const newText = e.target.value;
                                    if (!capabilities.maxTextLength || newText.length <= capabilities.maxTextLength) {
                                        setText(newText);
                                    }
                                }}
                                maxLength={capabilities.maxTextLength}
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium">音色 ID</label>
                            <input
                                type="text"
                                className="w-full h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                placeholder="音色 ID（如 vc_cancan）"
                                value={voiceId}
                                onChange={(e) => setVoiceId(e.target.value)}
                            />
                            {capabilities.maxVoices && (
                                <p className="text-xs text-muted-foreground">
                                    该模型提供 {capabilities.maxVoices} 种音色可选
                                </p>
                            )}
                        </div>

                        {/* Language Selector */}
                        {capabilities.supportedLanguages && capabilities.supportedLanguages.length > 0 && (
                            <ChipSelector
                                label="语言"
                                value={language}
                                onChange={(value) => value !== null && setLanguage(value)}
                                options={capabilities.supportedLanguages.map(lang => ({
                                    value: lang,
                                    label: lang
                                }))}
                            />
                        )}

                        {/* Format Selector */}
                        {capabilities.supportedFormats && capabilities.supportedFormats.length > 0 && (
                            <ChipSelector
                                label="音频格式"
                                value={format}
                                onChange={(value) => value !== null && setFormat(value)}
                                options={capabilities.supportedFormats.map(fmt => ({
                                    value: fmt,
                                    label: fmt.toUpperCase()
                                }))}
                                note={capabilities.defaultFormat ? `默认: ${capabilities.defaultFormat.toUpperCase()}` : undefined}
                            />
                        )}

                        {/* Controllable Parameters */}
                        {capabilities.controllableParameters && capabilities.controllableParameters.length > 0 && (
                            <div className="space-y-2">
                                <label className="text-sm font-medium">可控参数</label>
                                <div className="flex flex-wrap gap-1.5">
                                    {capabilities.controllableParameters.map(param => (
                                        <span
                                            key={param}
                                            className="inline-flex items-center gap-1 text-[10px] bg-muted text-muted-foreground px-2 py-1 rounded"
                                        >
                                            {param === "speed" && "语速"}
                                            {param === "pitch" && "音高"}
                                            {param === "volume" && "音量"}
                                            {param === "emotion" && "情感"}
                                        </span>
                                    ))}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    该模型支持以上参数控制（当前 playground 暂未实现）
                                </p>
                            </div>
                        )}

                        <Button
                            className="w-full"
                            size="lg"
                            onClick={handleGenerate}
                            disabled={isGenerating || !text || !voiceId}
                        >
                            {isGenerating ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    正在合成...
                                </>
                            ) : (
                                <>
                                    <Mic className="mr-2 h-4 w-4" />
                                    生成音频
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
                    {audioResult ? (
                        <div className="flex-1 flex flex-col items-center justify-center p-8 overflow-auto">
                            <Card className="max-w-md w-full shadow-lg">
                                <CardHeader>
                                    <div className="flex items-center justify-between">
                                        <CardTitle className="text-base">生成结果</CardTitle>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className="gap-2"
                                            onClick={downloadAudio}
                                        >
                                            <Download className="h-4 w-4" />
                                            下载
                                        </Button>
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="flex items-center justify-center h-32 bg-muted rounded-lg text-primary">
                                        <Mic className="w-12 h-12" />
                                    </div>

                                    <audio
                                        controls
                                        className="w-full"
                                        src={`data:${audioResult.mimeType};base64,${audioResult.audioData}`}
                                    />

                                    <div className="flex items-center justify-between text-xs text-muted-foreground pt-2 border-t">
                                        <span>格式: {audioResult.mimeType.split('/')[1].toUpperCase()}</span>
                                        {capabilities.defaultSampleRate && (
                                            <span>采样率: {capabilities.defaultSampleRate}Hz</span>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    ) : (
                        <div className="h-full flex flex-col items-center justify-center text-center text-muted-foreground p-6">
                            <div className="w-24 h-24 bg-muted rounded-xl mx-auto mb-4 flex items-center justify-center">
                                <Mic className="w-10 h-10 opacity-20" />
                            </div>
                            <p className="text-sm">输入文本并点击生成</p>
                            {selectedModel && (
                                <p className="text-xs mt-2 text-muted-foreground">
                                    使用 {selectedModel.name} 进行语音合成
                                </p>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
