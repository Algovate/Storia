"use client";

import { useEffect, useState } from "react";
import { Loader2, Mic, Info, CheckCircle2, Download, Volume2, Zap, AlertCircle, Code } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChipSelector } from "@/components/ui/ChipSelector";
import { PlaygroundLayout } from "@/components/admin/playground/PlaygroundLayout";
import { usePlaygroundModels } from "@/hooks/usePlaygroundModels";
import { useDebugInfo } from "@/hooks/useDebugInfo";
import { useRequireAdmin } from "@/hooks/useRequireAdmin";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { PlaygroundLogs, Log } from "@/components/admin/playground/PlaygroundLogs";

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
    const { isLoading: isVerifying } = useRequireAdmin();

    // Use shared hooks
    const { models, isLoading, selectedModel, setSelectedModel, error, setError } = usePlaygroundModels({ type: "tts" });
    const { showDebugSheet, setShowDebugSheet, aiProviderRequest, aiProviderResponse, extractDebugInfo } = useDebugInfo();

    // 语音合成状态
    const [isGenerating, setIsGenerating] = useState(false);
    const [text, setText] = useState("你好，这是一次文本转语音能力测试。");
    const [voiceId, setVoiceId] = useState("vc_cancan");
    const [format, setFormat] = useState<string>("");
    const [language, setLanguage] = useState<string>("");
    const [audioResult, setAudioResult] = useState<{ audioData: string; mimeType: string } | null>(null);

    // Logging state
    const [logs, setLogs] = useState<Log[]>([]);

    const addLog = (message: string, type: 'info' | 'success' | 'error' | 'warning' = 'info') => {
        const time = new Date().toLocaleTimeString();
        setLogs(prev => [...prev, { time, message, type }]);
    };

    // 获取模型能力
    const capabilities = (selectedModel?.detailedCapabilities as TTSCapabilities) || {};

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
        setError(null);
        setAudioResult(null);
        setLogs([]); // Clear logs
        addLog(`开始语音合成...`, 'info');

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

            // Extract debug info
            extractDebugInfo(data);

            if (!res.ok) {
                throw new Error(data.error || "生成失败");
            }

            if (data.type === "tts" && data.data) {
                setAudioResult(data.data);
                addLog('语音合成成功', 'success');
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : "发生错误";
            setError(errorMessage);
            addLog(`生成失败: ${errorMessage}`, 'error');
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

    const formatTextLength = (length?: number) => {
        if (!length) return "未知";
        if (length >= 1000) return `${(length / 1000).toFixed(0)}K`;
        return length.toString();
    };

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
            title="模型试验场 / 文本转语音"
            icon={Mic}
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
                                    {capabilities.maxTextLength && (
                                        <div className="flex items-center gap-1.5 p-1.5 rounded bg-background/50">
                                            <Info className="h-3 w-3 text-muted-foreground shrink-0" />
                                            <div className="min-w-0">
                                                <div className="text-muted-foreground truncate">最大长度</div>
                                                <div className="font-medium truncate">{formatTextLength(capabilities.maxTextLength)}</div>
                                            </div>
                                        </div>
                                    )}
                                    {capabilities.defaultSampleRate && (
                                        <div className="flex items-center gap-1.5 p-1.5 rounded bg-background/50">
                                            <Volume2 className="h-3 w-3 text-muted-foreground shrink-0" />
                                            <div className="min-w-0">
                                                <div className="text-muted-foreground truncate">采样率</div>
                                                <div className="font-medium truncate">{capabilities.defaultSampleRate}Hz</div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                                <div className="flex flex-wrap gap-1">
                                    {capabilities.supportsStreaming && (
                                        <span className="inline-flex items-center gap-0.5 text-[9px] bg-blue-500/10 text-blue-600 dark:text-blue-400 px-1.5 py-0.5 rounded border border-blue-500/20">
                                            <Zap className="h-2.5 w-2.5" />
                                            流式输出
                                        </span>
                                    )}
                                    {capabilities.supportsVoiceCloning && (
                                        <span className="inline-flex items-center gap-0.5 text-[9px] bg-purple-500/10 text-purple-600 dark:text-purple-400 px-1.5 py-0.5 rounded border border-purple-500/20">
                                            <CheckCircle2 className="h-2.5 w-2.5" />
                                            音色克隆
                                        </span>
                                    )}
                                    {capabilities.lowLatency && (
                                        <span className="inline-flex items-center gap-0.5 text-[9px] bg-green-500/10 text-green-600 dark:text-green-400 px-1.5 py-0.5 rounded border border-green-500/20">
                                            <Zap className="h-2.5 w-2.5" />
                                            低延迟
                                        </span>
                                    )}
                                    {capabilities.maxVoices && (
                                        <span className="inline-flex items-center gap-0.5 text-[9px] bg-orange-500/10 text-orange-600 dark:text-orange-400 px-1.5 py-0.5 rounded border border-orange-500/20">
                                            <Mic className="h-2.5 w-2.5" />
                                            {capabilities.maxVoices} 音色
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="p-3 space-y-3">
                        {/* Text Input */}
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-medium">文本</label>
                                {capabilities.maxTextLength && (
                                    <span className="text-[10px] text-muted-foreground">
                                        {text.length} / {formatTextLength(capabilities.maxTextLength)}
                                    </span>
                                )}
                            </div>
                            <textarea
                                className="w-full min-h-[80px] rounded-md border border-input bg-background px-2.5 py-1.5 text-xs shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none"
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

                        {/* Voice ID */}
                        <div className="space-y-1.5">
                            <label className="text-xs font-medium">音色 ID</label>
                            <input
                                type="text"
                                className="w-full h-8 rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                placeholder="音色 ID（如 vc_cancan）"
                                value={voiceId}
                                onChange={(e) => setVoiceId(e.target.value)}
                            />
                            {capabilities.maxVoices && (
                                <p className="text-[10px] text-muted-foreground">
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
                            <div className="space-y-1.5">
                                <label className="text-xs font-medium">可控参数</label>
                                <div className="flex flex-wrap gap-1.5">
                                    {capabilities.controllableParameters.map(param => (
                                        <span
                                            key={param}
                                            className="inline-flex items-center gap-1 text-[9px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded border border-border"
                                        >
                                            {param === "speed" && "语速"}
                                            {param === "pitch" && "音高"}
                                            {param === "volume" && "音量"}
                                            {param === "emotion" && "情感"}
                                        </span>
                                    ))}
                                </div>
                                <p className="text-[10px] text-muted-foreground">
                                    该模型支持以上参数控制（当前 playground 暂未实现）
                                </p>
                            </div>
                        )}

                        <Button
                            className="w-full"
                            size="sm"
                            onClick={handleGenerate}
                            disabled={isGenerating || !text || !voiceId}
                        >
                            {isGenerating ? (
                                <>
                                    <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                                    正在合成...
                                </>
                            ) : (
                                <>
                                    <Mic className="mr-2 h-3.5 w-3.5" />
                                    生成音频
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
                    {audioResult ? (
                        <div className="flex-1 flex flex-col p-4 overflow-auto">
                            <div className="w-full max-w-4xl mx-auto space-y-4">
                                <Card className="shadow-lg border bg-card/50">
                                    <div className="p-3 border-b flex items-center justify-between bg-muted/20">
                                        <div className="flex items-center gap-2">
                                            <Mic className="h-4 w-4 text-primary" />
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
                                    <div className="p-4 space-y-3">
                                        <div className="flex items-center justify-center h-32 bg-muted/30 rounded-lg text-primary">
                                            <Mic className="w-12 h-12 opacity-50" />
                                        </div>

                                        <audio
                                            controls
                                            className="w-full"
                                            src={`data:${audioResult.mimeType};base64,${audioResult.audioData}`}
                                        />

                                        <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-2 border-t">
                                            <span>格式: {audioResult.mimeType.split('/')[1].toUpperCase()}</span>
                                            {capabilities.defaultSampleRate && (
                                                <span>采样率: {capabilities.defaultSampleRate}Hz</span>
                                            )}
                                        </div>

                                        <div className="flex justify-end">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                className="h-7 text-xs"
                                                onClick={() => {
                                                    downloadAudio();
                                                    addLog('开始下载音频', 'info');
                                                }}
                                            >
                                                <Download className="h-3.5 w-3.5 mr-1.5" />
                                                下载
                                            </Button>
                                        </div>
                                    </div>
                                </Card>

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
                                <Mic className="w-12 h-12 opacity-30" />
                            </div>
                            <p className="text-sm font-medium mb-1">输入文本并点击生成</p>
                            {selectedModel && (
                                <p className="text-xs mt-1.5 text-muted-foreground">
                                    使用 <span className="font-medium text-foreground">{selectedModel.name}</span> 进行语音合成
                                </p>
                            )}
                        </div>
                    )}
                </>
            }
        />
    );
}
