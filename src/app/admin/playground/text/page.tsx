"use client";

import { useEffect, useState } from "react";
import { Loader2, MessageSquare, Send, Info, Code, Zap, Eye, XCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PlaygroundLayout } from "@/components/admin/playground/PlaygroundLayout";
import { usePlaygroundModels } from "@/hooks/usePlaygroundModels";
import { useDebugInfo } from "@/hooks/useDebugInfo";
import { useRequireAdmin } from "@/hooks/useRequireAdmin";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { PlaygroundLogs, Log } from "@/components/admin/playground/PlaygroundLogs";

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
    const { isLoading: isVerifying } = useRequireAdmin();

    // Use shared hooks
    const { models, isLoading, selectedModel, setSelectedModel, error, setError } = usePlaygroundModels({ type: "text" });
    const { showDebugSheet, setShowDebugSheet, aiProviderRequest, aiProviderResponse, extractDebugInfo } = useDebugInfo();

    // 文本生成状态
    const [isGenerating, setIsGenerating] = useState(false);
    const [systemPrompt, setSystemPrompt] = useState("");
    const [userPrompt, setUserPrompt] = useState("用 5 岁孩子能理解的方式解释量子计算的概念。");
    const [temperature, setTemperature] = useState(0.7);
    const [maxTokens, setMaxTokens] = useState(1024);
    const [useJsonMode, setUseJsonMode] = useState(false);
    const [conversationMode, setConversationMode] = useState(false);
    const [conversationHistory, setConversationHistory] = useState<ConversationMessage[]>([]);
    const [textResult, setTextResult] = useState<string | null>(null);

    // Logging state
    const [logs, setLogs] = useState<Log[]>([]);

    const addLog = (message: string, type: 'info' | 'success' | 'error' | 'warning' = 'info') => {
        const time = new Date().toLocaleTimeString();
        setLogs(prev => [...prev, { time, message, type }]);
    };

    // 获取模型能力
    const capabilities = (selectedModel?.detailedCapabilities as TextCapabilities) || {};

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

            // Extract debug info
            extractDebugInfo(data);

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
            addLog('文本生成成功', 'success');
        } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : "发生错误";
            setError(errorMessage);
            addLog(`生成失败: ${errorMessage}`, 'error');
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
            title="模型试验场 / 文本生成"
            icon={MessageSquare}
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
                                    {capabilities.contextWindow && (
                                        <div className="flex items-center gap-1.5 p-1.5 rounded bg-background/50">
                                            <Info className="h-3 w-3 text-muted-foreground shrink-0" />
                                            <div className="min-w-0">
                                                <div className="text-muted-foreground truncate">上下文</div>
                                                <div className="font-medium truncate">{formatTokenCount(capabilities.contextWindow)}</div>
                                            </div>
                                        </div>
                                    )}
                                    {capabilities.maxOutputTokens && (
                                        <div className="flex items-center gap-1.5 p-1.5 rounded bg-background/50">
                                            <Zap className="h-3 w-3 text-muted-foreground shrink-0" />
                                            <div className="min-w-0">
                                                <div className="text-muted-foreground truncate">输出</div>
                                                <div className="font-medium truncate">{formatTokenCount(capabilities.maxOutputTokens)}</div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                                <div className="flex flex-wrap gap-1">
                                    {capabilities.supportsVision && (
                                        <span className="inline-flex items-center gap-0.5 text-[9px] bg-blue-500/10 text-blue-600 dark:text-blue-400 px-1.5 py-0.5 rounded border border-blue-500/20">
                                            <Eye className="h-2.5 w-2.5" />
                                            视觉
                                        </span>
                                    )}
                                    {capabilities.supportsFunctionCalling && (
                                        <span className="inline-flex items-center gap-0.5 text-[9px] bg-purple-500/10 text-purple-600 dark:text-purple-400 px-1.5 py-0.5 rounded border border-purple-500/20">
                                            <Code className="h-2.5 w-2.5" />
                                            函数调用
                                        </span>
                                    )}
                                    {capabilities.supportsJsonMode && (
                                        <span className="inline-flex items-center gap-0.5 text-[9px] bg-green-500/10 text-green-600 dark:text-green-400 px-1.5 py-0.5 rounded border border-green-500/20">
                                            <Code className="h-2.5 w-2.5" />
                                            JSON 模式
                                        </span>
                                    )}
                                    {capabilities.supportsStreaming && (
                                        <span className="inline-flex items-center gap-0.5 text-[9px] bg-orange-500/10 text-orange-600 dark:text-orange-400 px-1.5 py-0.5 rounded border border-orange-500/20">
                                            <Zap className="h-2.5 w-2.5" />
                                            流式
                                        </span>
                                    )}
                                    {capabilities.supportsThinking && (
                                        <span className="inline-flex items-center gap-0.5 text-[9px] bg-amber-500/10 text-amber-600 dark:text-amber-400 px-1.5 py-0.5 rounded border border-amber-500/20">
                                            <MessageSquare className="h-2.5 w-2.5" />
                                            思考链
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="p-3 space-y-3">
                        {/* System Prompt */}
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-medium">系统提示词</label>
                                <span className="text-[10px] text-muted-foreground">可选</span>
                            </div>
                            <textarea
                                className="w-full min-h-[80px] rounded-md border border-input bg-background px-2.5 py-1.5 text-xs shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring font-mono resize-none"
                                placeholder="定义模型的角色和行为..."
                                value={systemPrompt}
                                onChange={(e) => setSystemPrompt(e.target.value)}
                            />
                        </div>

                        {/* User Prompt */}
                        <div className="space-y-1.5">
                            <label className="text-xs font-medium">用户提示词</label>
                            <textarea
                                className="w-full min-h-[100px] rounded-md border border-input bg-background px-2.5 py-1.5 text-xs shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring font-mono resize-none"
                                placeholder="输入提示词..."
                                value={userPrompt}
                                onChange={(e) => setUserPrompt(e.target.value)}
                            />
                        </div>

                        {/* Options */}
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-medium">对话模式</label>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setConversationMode(!conversationMode);
                                        if (!conversationMode) {
                                            setConversationHistory([]);
                                        }
                                    }}
                                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${conversationMode ? "bg-primary" : "bg-muted"
                                        }`}
                                >
                                    <span
                                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${conversationMode ? "translate-x-5" : "translate-x-0.5"
                                            }`}
                                    />
                                </button>
                            </div>

                            {capabilities.supportsJsonMode && (
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-medium">JSON 模式</label>
                                    <button
                                        type="button"
                                        onClick={() => setUseJsonMode(!useJsonMode)}
                                        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${useJsonMode ? "bg-primary" : "bg-muted"
                                            }`}
                                    >
                                        <span
                                            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${useJsonMode ? "translate-x-5" : "translate-x-0.5"
                                                }`}
                                        />
                                    </button>
                                </div>
                            )}

                            {conversationMode && conversationHistory.length > 0 && (
                                <div className="flex items-center justify-between">
                                    <span className="text-xs text-muted-foreground">
                                        对话轮数: {conversationHistory.length / 2}
                                    </span>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={handleClearConversation}
                                        className="h-6 text-[10px]"
                                    >
                                        清空对话
                                    </Button>
                                </div>
                            )}
                        </div>

                        {/* Parameters */}
                        <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1.5">
                                <label className="text-xs font-medium">温度</label>
                                <input
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    max="2"
                                    className="w-full h-8 rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-sm"
                                    value={temperature}
                                    onChange={(e) => setTemperature(parseFloat(e.target.value) || 0)}
                                />
                                <p className="text-[10px] text-muted-foreground">
                                    默认: {capabilities.defaultTemperature?.toFixed(1) || "0.7"}
                                </p>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-xs font-medium">最大 Token</label>
                                <input
                                    type="number"
                                    step="1"
                                    min="1"
                                    max={capabilities.maxOutputTokens || 8192}
                                    className="w-full h-8 rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-sm"
                                    value={maxTokens}
                                    onChange={(e) => setMaxTokens(parseInt(e.target.value) || 1024)}
                                />
                                <p className="text-[10px] text-muted-foreground">
                                    最大: {formatTokenCount(capabilities.maxOutputTokens)}
                                </p>
                            </div>
                        </div>

                        {/* Generate Button */}
                        <Button
                            className="w-full"
                            size="sm"
                            onClick={handleGenerate}
                            disabled={isGenerating || (!userPrompt.trim() && !systemPrompt.trim())}
                        >
                            {isGenerating ? (
                                <>
                                    <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                                    正在生成...
                                </>
                            ) : (
                                <>
                                    <Send className="mr-2 h-3.5 w-3.5" />
                                    {conversationMode ? "发送消息" : "生成文本"}
                                </>
                            )}
                        </Button>

                        {error && (
                            <div className="p-2 rounded-md bg-destructive/10 text-destructive text-xs flex items-start gap-1.5">
                                <XCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                                <span>{error}</span>
                            </div>
                        )}
                    </div>
                </div>
            }
            rightPanel={
                <>
                    {conversationMode && conversationHistory.length > 0 ? (
                        <div className="flex-1 overflow-y-auto p-4 space-y-3">
                            {conversationHistory.map((msg, idx) => (
                                <div
                                    key={idx}
                                    className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                                >
                                    <div
                                        className={`max-w-[80%] rounded-lg px-3 py-2 ${msg.role === "user"
                                            ? "bg-primary text-primary-foreground"
                                            : "bg-card border shadow-sm"
                                            }`}
                                    >
                                        <div className="text-xs leading-relaxed whitespace-pre-wrap">
                                            {msg.content}
                                        </div>
                                    </div>
                                </div>
                            ))}
                            {isGenerating && (
                                <div className="flex justify-start">
                                    <div className="bg-card border rounded-lg px-3 py-2 shadow-sm">
                                        <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : textResult ? (
                        <div className="flex-1 flex flex-col p-4 overflow-auto">
                            <div className="w-full max-w-4xl mx-auto space-y-4">
                                <Card className="shadow-lg border bg-card/50">
                                    <div className="p-3 border-b flex items-center justify-between bg-muted/20">
                                        <div className="flex items-center gap-2">
                                            <MessageSquare className="h-4 w-4 text-primary" />
                                            <span className="text-sm font-medium">生成结果</span>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            {useJsonMode && (
                                                <span className="text-[10px] bg-green-500/10 text-green-600 dark:text-green-400 px-1.5 py-0.5 rounded">
                                                    JSON 模式
                                                </span>
                                            )}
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

                                    <div className="p-4">
                                        <div className="text-xs leading-relaxed whitespace-pre-wrap font-mono bg-muted/30 rounded-md p-3 max-h-[60vh] overflow-auto">
                                            {useJsonMode ? (() => {
                                                try {
                                                    const parsed = JSON.parse(textResult);
                                                    return (
                                                        <pre className="text-[10px] overflow-x-auto">
                                                            {JSON.stringify(parsed, null, 2)}
                                                        </pre>
                                                    );
                                                } catch (parseError) {
                                                    return (
                                                        <div className="space-y-2">
                                                            <div className="flex items-start gap-1.5 p-2 rounded bg-destructive/10 text-destructive text-[10px]">
                                                                <XCircle className="h-3 w-3 mt-0.5 shrink-0" />
                                                                <div>
                                                                    <p className="font-medium">JSON 解析失败</p>
                                                                    <p className="mt-1 text-muted-foreground">
                                                                        {parseError instanceof Error ? parseError.message : "响应不是有效的 JSON 格式"}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                            <div className="pt-2 border-t">
                                                                <p className="text-[10px] text-muted-foreground mb-2">原始响应：</p>
                                                                <pre className="text-[10px] overflow-x-auto text-foreground">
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
                                <MessageSquare className="w-12 h-12 opacity-30" />
                            </div>
                            <p className="text-sm font-medium mb-1">返回内容会显示在此处</p>
                            {selectedModel && (
                                <p className="text-xs mt-1.5 text-muted-foreground">
                                    使用 <span className="font-medium text-foreground">{selectedModel.name}</span> 进行文本生成
                                </p>
                            )}
                        </div>
                    )}
                </>
            }
        />
    );
}
