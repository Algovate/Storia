"use client";

import { useEffect, useState } from "react";
import { Loader2, ArrowLeft, MessageSquare, Send, Info, Code, Zap, Eye, XCircle } from "lucide-react";
import Link from "next/link";
import { ModelDefinition } from "../types";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CompactSelect } from "@/components/ui/CompactSelect";

interface TextCapabilities {
    contextWindow?: number;
    maxOutputTokens?: number;
    supportsVision?: boolean;
    supportsFunctionCalling?: boolean;
    supportsJsonMode?: boolean;
    supportsStreaming?: boolean;
    supportsThinking?: boolean;
    defaultTemperature?: number;
    pricingTier?: string;
}

interface ConversationMessage {
    role: "user" | "assistant";
    content: string;
}

export default function TextPlaygroundPage() {
    // 公共状态
    const [models, setModels] = useState<ModelDefinition[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedModel, setSelectedModel] = useState<ModelDefinition | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // 文本生成状态
    const [systemPrompt, setSystemPrompt] = useState("");
    const [userPrompt, setUserPrompt] = useState("用 5 岁孩子能理解的方式解释量子计算的概念。");
    const [temperature, setTemperature] = useState(0.7);
    const [maxTokens, setMaxTokens] = useState(1024);
    const [useJsonMode, setUseJsonMode] = useState(false);
    const [conversationMode, setConversationMode] = useState(false);
    const [conversationHistory, setConversationHistory] = useState<ConversationMessage[]>([]);
    const [textResult, setTextResult] = useState<string | null>(null);

    // 获取模型能力
    const capabilities = (selectedModel?.detailedCapabilities as TextCapabilities) || {};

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
                setError("加载模型失败");
            } finally {
                setIsLoading(false);
            }
        };

        fetchModels();
    }, []);

    // 更新默认参数
    useEffect(() => {
        if (selectedModel?.detailedCapabilities) {
            const caps = (selectedModel.detailedCapabilities as TextCapabilities) || {};
            if (typeof caps.defaultTemperature === 'number') {
                setTemperature(caps.defaultTemperature);
            }
            if (typeof caps.maxOutputTokens === 'number') {
                setMaxTokens(Math.min(caps.maxOutputTokens, 8192));
            }
            // 如果模型不支持 JSON 模式，禁用该选项
            if (!caps.supportsJsonMode && useJsonMode) {
                setUseJsonMode(false);
            }
        }
    }, [selectedModel, useJsonMode]);

    const handleGenerate = async () => {
        if (!selectedModel || (!userPrompt.trim() && !systemPrompt.trim())) return;

        setIsGenerating(true);
        setError(null);
        setTextResult(null);

        try {
            // 构建消息内容
            const contents: Array<{ role?: string; parts: Array<{ text: string }> }> = [];
            
            // 如果有系统提示词，添加到第一条消息
            if (systemPrompt.trim()) {
                contents.push({
                    role: "system",
                    parts: [{ text: systemPrompt.trim() }]
                });
            }

            // 如果是对话模式，添加历史记录
            if (conversationMode && conversationHistory.length > 0) {
                conversationHistory.forEach(msg => {
                    contents.push({
                        role: msg.role === "assistant" ? "model" : "user",
                        parts: [{ text: msg.content }]
                    });
                });
            }

            // 添加当前用户消息
            if (userPrompt.trim()) {
                contents.push({
                    role: "user",
                    parts: [{ text: userPrompt.trim() }]
                });
            }

            const requestBody: Record<string, unknown> = {
                modelId: selectedModel.id,
                modelType: selectedModel.type,
                prompt: userPrompt.trim() || systemPrompt.trim(),
                temperature,
                maxTokens,
            };

            // 如果使用 JSON 模式，添加配置
            if (useJsonMode && capabilities.supportsJsonMode) {
                requestBody.responseMimeType = "application/json";
            }

            // 如果有系统提示词，单独传递
            if (systemPrompt.trim()) {
                requestBody.systemInstruction = systemPrompt.trim();
            }

            const res = await fetch("/api/admin/playground/test", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(requestBody),
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || "生成失败");
            }

            if (data.type === "text" && data.data) {
                const resultText = data.data.text;
                setTextResult(resultText);
                
                // 如果是对话模式，更新历史记录
                if (conversationMode) {
                    setConversationHistory(prev => [
                        ...prev,
                        { role: "user", content: userPrompt.trim() },
                        { role: "assistant", content: resultText }
                    ]);
                    setUserPrompt(""); // 清空输入框
                }
            }
        } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : "发生错误";
            setError(errorMessage);
        } finally {
            setIsGenerating(false);
        }
    };

    const handleClearConversation = () => {
        setConversationHistory([]);
        setTextResult(null);
    };

    const formatTokenCount = (count?: number) => {
        if (!count) return "未知";
        if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
        if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
        return count.toString();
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
                    <h1 className="font-semibold text-lg">大模型 / 文本生成</h1>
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
                                {capabilities.pricingTier && (
                                    <span className="text-[10px] bg-muted text-muted-foreground px-2 py-0.5 rounded">
                                        {capabilities.pricingTier}
                                    </span>
                                )}
                            </div>
                            <div className="grid grid-cols-2 gap-2 text-xs">
                                {capabilities.contextWindow && (
                                    <div className="flex items-center gap-1.5">
                                        <Info className="h-3 w-3 text-muted-foreground" />
                                        <span className="text-muted-foreground">上下文:</span>
                                        <span className="font-medium">{formatTokenCount(capabilities.contextWindow)}</span>
                                    </div>
                                )}
                                {capabilities.maxOutputTokens && (
                                    <div className="flex items-center gap-1.5">
                                        <Zap className="h-3 w-3 text-muted-foreground" />
                                        <span className="text-muted-foreground">输出:</span>
                                        <span className="font-medium">{formatTokenCount(capabilities.maxOutputTokens)}</span>
                                    </div>
                                )}
                            </div>
                            <div className="flex flex-wrap gap-1.5 mt-2">
                                {capabilities.supportsVision && (
                                    <span className="inline-flex items-center gap-1 text-[10px] bg-blue-500/10 text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded">
                                        <Eye className="h-3 w-3" />
                                        视觉
                                    </span>
                                )}
                                {capabilities.supportsFunctionCalling && (
                                    <span className="inline-flex items-center gap-1 text-[10px] bg-purple-500/10 text-purple-600 dark:text-purple-400 px-2 py-0.5 rounded">
                                        <Code className="h-3 w-3" />
                                        函数调用
                                    </span>
                                )}
                                {capabilities.supportsJsonMode && (
                                    <span className="inline-flex items-center gap-1 text-[10px] bg-green-500/10 text-green-600 dark:text-green-400 px-2 py-0.5 rounded">
                                        <Code className="h-3 w-3" />
                                        JSON 模式
                                    </span>
                                )}
                                {capabilities.supportsStreaming && (
                                    <span className="inline-flex items-center gap-1 text-[10px] bg-orange-500/10 text-orange-600 dark:text-orange-400 px-2 py-0.5 rounded">
                                        <Zap className="h-3 w-3" />
                                        流式
                                    </span>
                                )}
                                {capabilities.supportsThinking && (
                                    <span className="inline-flex items-center gap-1 text-[10px] bg-amber-500/10 text-amber-600 dark:text-amber-400 px-2 py-0.5 rounded">
                                        <MessageSquare className="h-3 w-3" />
                                        思考链
                                    </span>
                                )}
                            </div>
                        </div>
                    )}

                    <div className="p-4 space-y-4">
                        {/* System Prompt */}
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <label className="text-sm font-medium">系统提示词</label>
                                <span className="text-xs text-muted-foreground">可选</span>
                            </div>
                            <textarea
                                className="w-full min-h-[100px] rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring font-mono resize-none"
                                placeholder="定义模型的角色和行为..."
                                value={systemPrompt}
                                onChange={(e) => setSystemPrompt(e.target.value)}
                            />
                        </div>

                        {/* User Prompt */}
                        <div className="space-y-2">
                            <label className="text-sm font-medium">用户提示词</label>
                            <textarea
                                className="w-full min-h-[150px] rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring font-mono resize-none"
                                placeholder="输入提示词..."
                                value={userPrompt}
                                onChange={(e) => setUserPrompt(e.target.value)}
                            />
                        </div>

                        {/* Options */}
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <label className="text-sm font-medium">对话模式</label>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setConversationMode(!conversationMode);
                                        if (!conversationMode) {
                                            setConversationHistory([]);
                                        }
                                    }}
                                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                                        conversationMode ? "bg-primary" : "bg-muted"
                                    }`}
                                >
                                    <span
                                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                                            conversationMode ? "translate-x-5" : "translate-x-0.5"
                                        }`}
                                    />
                                </button>
                            </div>

                            {capabilities.supportsJsonMode && (
                                <div className="flex items-center justify-between">
                                    <label className="text-sm font-medium">JSON 模式</label>
                                    <button
                                        type="button"
                                        onClick={() => setUseJsonMode(!useJsonMode)}
                                        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                                            useJsonMode ? "bg-primary" : "bg-muted"
                                        }`}
                                    >
                                        <span
                                            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                                                useJsonMode ? "translate-x-5" : "translate-x-0.5"
                                            }`}
                                        />
                                    </button>
                                </div>
                            )}

                            {conversationMode && conversationHistory.length > 0 && (
                                <div className="flex items-center justify-between">
                                    <span className="text-sm text-muted-foreground">
                                        对话轮数: {conversationHistory.length / 2}
                                    </span>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={handleClearConversation}
                                        className="h-7 text-xs"
                                    >
                                        清空对话
                                    </Button>
                                </div>
                            )}
                        </div>

                        {/* Parameters */}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label className="text-sm font-medium">温度</label>
                                <input
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    max="2"
                                    className="w-full h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                                    value={temperature}
                                    onChange={(e) => setTemperature(parseFloat(e.target.value) || 0)}
                                />
                                <p className="text-xs text-muted-foreground">
                                    默认: {capabilities.defaultTemperature?.toFixed(1) || "0.7"}
                                </p>
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-medium">最大 Token</label>
                                <input
                                    type="number"
                                    step="1"
                                    min="1"
                                    max={capabilities.maxOutputTokens || 8192}
                                    className="w-full h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                                    value={maxTokens}
                                    onChange={(e) => setMaxTokens(parseInt(e.target.value) || 1024)}
                                />
                                <p className="text-xs text-muted-foreground">
                                    最大: {formatTokenCount(capabilities.maxOutputTokens)}
                                </p>
                            </div>
                        </div>

                        {/* Generate Button */}
                        <Button
                            className="w-full"
                            size="lg"
                            onClick={handleGenerate}
                            disabled={isGenerating || (!userPrompt.trim() && !systemPrompt.trim())}
                        >
                            {isGenerating ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    正在生成...
                                </>
                            ) : (
                                <>
                                    <Send className="mr-2 h-4 w-4" />
                                    {conversationMode ? "发送消息" : "生成文本"}
                                </>
                            )}
                        </Button>

                        {error && (
                            <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm flex items-start gap-2">
                                <XCircle className="h-4 w-4 mt-0.5 shrink-0" />
                                <span>{error}</span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Right: Result */}
                <div className="flex-1 bg-muted/20 flex flex-col overflow-hidden relative">
                    {conversationMode && conversationHistory.length > 0 ? (
                        <div className="flex-1 overflow-y-auto p-6 space-y-4">
                            {conversationHistory.map((msg, idx) => (
                                <div
                                    key={idx}
                                    className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                                >
                                    <div
                                        className={`max-w-[80%] rounded-lg px-4 py-3 ${
                                            msg.role === "user"
                                                ? "bg-primary text-primary-foreground"
                                                : "bg-card border shadow-sm"
                                        }`}
                                    >
                                        <div className="text-sm whitespace-pre-wrap leading-relaxed">
                                            {msg.content}
                                        </div>
                                    </div>
                                </div>
                            ))}
                            {isGenerating && (
                                <div className="flex justify-start">
                                    <div className="bg-card border rounded-lg px-4 py-3 shadow-sm">
                                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : textResult ? (
                        <div className="flex-1 overflow-y-auto p-6">
                            <Card>
                                <CardHeader>
                                    <div className="flex items-center justify-between">
                                        <CardTitle className="text-base">生成结果</CardTitle>
                                        {useJsonMode && (
                                            <span className="text-xs bg-green-500/10 text-green-600 dark:text-green-400 px-2 py-1 rounded">
                                                JSON 模式
                                            </span>
                                        )}
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    <div className="text-sm leading-relaxed whitespace-pre-wrap font-mono bg-muted/30 rounded-md p-4">
                                        {useJsonMode ? (() => {
                                            try {
                                                const parsed = JSON.parse(textResult);
                                                return (
                                                    <pre className="text-xs overflow-x-auto">
                                                        {JSON.stringify(parsed, null, 2)}
                                                    </pre>
                                                );
                                            } catch (parseError) {
                                                return (
                                                    <div className="space-y-2">
                                                        <div className="flex items-start gap-2 p-2 rounded bg-destructive/10 text-destructive text-xs">
                                                            <XCircle className="h-4 w-4 mt-0.5 shrink-0" />
                                                            <div>
                                                                <p className="font-medium">JSON 解析失败</p>
                                                                <p className="mt-1 text-muted-foreground">
                                                                    {parseError instanceof Error ? parseError.message : "响应不是有效的 JSON 格式"}
                                                                </p>
                                                            </div>
                                                        </div>
                                                        <div className="pt-2 border-t">
                                                            <p className="text-xs text-muted-foreground mb-2">原始响应：</p>
                                                            <pre className="text-xs overflow-x-auto text-foreground">
                                                                {textResult}
                                                            </pre>
                                                        </div>
                                                    </div>
                                                );
                                            }
                                        })() : (
                                            textResult
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    ) : (
                        <div className="h-full flex flex-col items-center justify-center text-center text-muted-foreground p-6">
                            <div className="w-24 h-24 bg-muted rounded-xl mx-auto mb-4 flex items-center justify-center">
                                <MessageSquare className="w-10 h-10 opacity-20" />
                            </div>
                            <p className="text-sm">返回内容会显示在此处</p>
                            {selectedModel && (
                                <p className="text-xs mt-2 text-muted-foreground">
                                    使用 {selectedModel.name} 进行文本生成
                                </p>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
