"use client";

import { useEffect, useState } from "react";
import { Loader2, ArrowLeft, Mic, Play } from "lucide-react";
import Link from "next/link";
import { ModelDefinition } from "../types";
import { Button } from "@/components/ui/Button";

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
    const [audioResult, setAudioResult] = useState<{ audioData: string; mimeType: string } | null>(null);

    // 模拟音色列表（理想情况从 API 获取）
    const voices = [
        { id: "vc_cancan", name: "灿灿（默认）" },
        { id: "en_us_1", name: "英文男声 1" },
        { id: "en_us_2", name: "英文女声 1" },
        // 可根据服务商补充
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
                setError("加载模型失败");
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
                    <h1 className="font-semibold text-lg">文本转语音</h1>
                </div>

                <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground mr-2">模型：</span>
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
                            <label className="text-sm font-medium">文本</label>
                            <textarea
                                className="w-full min-h-[120px] rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                placeholder="输入要朗读的文本..."
                                value={text}
                                onChange={(e) => setText(e.target.value)}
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
                            {/* 实际实现中应使用服务端返回的音色列表 */}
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
                                    正在合成...
                                </>
                            ) : (
                                "生成音频"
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
                                    下载
                                </Button>
                            </div>
                        </div>
                    ) : (
                        <div className="text-center text-muted-foreground">
                            <div className="w-24 h-24 bg-muted rounded-xl mx-auto mb-4 flex items-center justify-center">
                                <Mic className="w-10 h-10 opacity-20" />
                            </div>
                            <p>输入文本并点击生成</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
