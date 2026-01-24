"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { Switch } from "@/components/ui/switch";
import { Loader2, RefreshCw, ChevronDown, ChevronUp } from "lucide-react";
import { useRequireAdmin } from "@/hooks/useRequireAdmin";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";

interface ModelDefinition {
    id: string;
    name: string;
    provider: string;
    type: "image" | "video" | "tts" | "text" | "image_edit";
    description?: string;
    badge?: string;
    enabled: boolean;
    capabilities?: string[];
    detailedCapabilities?: Record<string, unknown>;
}

export default function ModelsAdminPage() {
    const { isLoading: isVerifying } = useRequireAdmin();
    
    const [models, setModels] = useState<ModelDefinition[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [testingModel, setTestingModel] = useState<string | null>(null);

    const fetchModels = async () => {
        setIsLoading(true);
        try {
            // 获取包含禁用项的全部模型与能力信息
            const res = await fetch("/api/models?admin=true&capabilities=true");
            const data = await res.json();
            setModels(data.models);
        } catch (error) {
            console.error("获取模型失败:", error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchModels();
    }, []);

    const handleTestModel = async (model: ModelDefinition) => {
        setTestingModel(model.id);
        // TODO: Implement actual test endpoint
        await new Promise(resolve => setTimeout(resolve, 1000));
        alert(`${model.name} 测试完成（模拟）`);
        setTestingModel(null);
    };

    const toggleModel = async (model: ModelDefinition) => {
        try {
            const newState = !model.enabled;
            const res = await fetch("/api/models", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id: model.id, enabled: newState }),
            });

            if (!res.ok)                 throw new Error("更新状态失败");


            // Optimistic update
            setModels(models.map(m =>
                m.id === model.id ? { ...m, enabled: newState } : m
            ));
        } catch (error) {
            console.error("Error toggling model:", error);
            alert("更新模型状态失败");
        }
    };

    const [expandedModels, setExpandedModels] = useState<Set<string>>(new Set());

    const toggleExpand = (modelId: string) => {
        setExpandedModels(prev => {
            const next = new Set(prev);
            if (next.has(modelId)) {
                next.delete(modelId);
            } else {
                next.add(modelId);
            }
            return next;
        });
    };

    const renderCapabilityValue = (value: unknown): string => {
        if (value === null || value === undefined) return "无";
        if (typeof value === "boolean") return value ? "✓" : "✗";
        if (Array.isArray(value)) return value.join(", ") || "无";
        if (typeof value === "object") {
            const obj = value as Record<string, unknown>;
            if (obj.min !== undefined && obj.max !== undefined) {
                return `${obj.min} - ${obj.max}`;
            }
            return JSON.stringify(value);
        }
        return String(value);
    };

    const renderCapabilities = (model: ModelDefinition) => {
        if (!model.detailedCapabilities) return null;

        const capabilities = model.detailedCapabilities;
        const isExpanded = expandedModels.has(model.id);

        return (
            <div className="mt-2 border-t pt-2">
                <Button
                    variant="ghost"
                    size="sm"
                    className="w-full justify-between h-7 text-xs"
                    onClick={() => toggleExpand(model.id)}
                >
                    <span>能力详情</span>
                    {isExpanded ? (
                        <ChevronUp className="h-3 w-3" />
                    ) : (
                        <ChevronDown className="h-3 w-3" />
                    )}
                </Button>
                {isExpanded && (
                    <div className="mt-2 space-y-1.5 text-xs">
                        {Object.entries(capabilities).map(([key, value]) => (
                            <div key={key} className="flex justify-between items-start gap-2">
                                <span className="text-muted-foreground font-medium capitalize">
                                    {key.replace(/([A-Z])/g, " $1").trim()}:
                                </span>
                                <span className="text-right font-mono text-[10px] break-words max-w-[60%]">
                                    {renderCapabilityValue(value)}
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        );
    };

    const renderModelList = (type: string) => {
        const filtered = models.filter(m => m.type === type);
        if (filtered.length === 0) return <div className="text-muted-foreground p-4">暂无模型。</div>;

        return (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filtered.map(model => (
                    <Card key={model.id} className={!model.enabled ? "opacity-60" : ""}>
                        <CardHeader className="pb-2">
                            <div className="flex justify-between items-start">
                                <CardTitle className="text-base font-medium truncate pr-2" title={model.name}>
                                    {model.name}
                                </CardTitle>
                                <Switch
                                    checked={model.enabled}
                                    onCheckedChange={() => toggleModel(model)}
                                />
                            </div>
                            <CardDescription className="text-xs">{model.provider} / {model.id}</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-3">
                                <p className="text-xs text-muted-foreground min-h-[2.5em]">
                                    {model.description || "暂无描述"}
                                </p>
                                <div className="flex flex-wrap gap-1">
                                    {model.badge && <Badge variant="outline" className="text-[10px] h-5">{model.badge}</Badge>}
                                    {model.capabilities?.map(cap => (
                                        <Badge key={cap} variant="secondary" className="text-[10px] h-5">{cap}</Badge>
                                    ))}
                                </div>
                                {renderCapabilities(model)}
                                <div className="pt-2 flex justify-end">
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-7 text-xs"
                                        onClick={() => handleTestModel(model)}
                                        disabled={!!testingModel}
                                    >
                                        {testingModel === model.id ? (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                                        ) : (
                                            <RefreshCw className="h-3.5 w-3.5 mr-1" />
                                        )}
                                        测试
                                    </Button>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>
        );
    };

    if (isVerifying) {
        return (
            <div className="flex items-center justify-center h-full">
                <LoadingSpinner size="lg" text="正在验证权限..." />
            </div>
        );
    }

    if (isLoading) {
        return <div className="flex items-center justify-center p-12"><Loader2 className="h-8 w-8 animate-spin" /></div>;
    }

    return (
        <div className="container mx-auto py-6 space-y-6">
            <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold tracking-tight">模型管理</h1>
                <Button variant="outline" onClick={fetchModels}>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    刷新
                </Button>
            </div>

            <Tabs defaultValue="image" className="space-y-4">
                <TabsList>
                    <TabsTrigger value="image">图像</TabsTrigger>
                    <TabsTrigger value="video">视频</TabsTrigger>
                    <TabsTrigger value="tts">语音</TabsTrigger>
                    <TabsTrigger value="text">大模型</TabsTrigger>
                </TabsList>

                <TabsContent value="image" className="space-y-4">
                    {renderModelList("image")}
                </TabsContent>
                <TabsContent value="video" className="space-y-4">
                    {renderModelList("video")}
                </TabsContent>
                <TabsContent value="tts" className="space-y-4">
                    {renderModelList("tts")}
                </TabsContent>
                <TabsContent value="text" className="space-y-4">
                    {renderModelList("text")}
                </TabsContent>
            </Tabs>
        </div>
    );
}
