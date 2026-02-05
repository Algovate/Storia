"use client";

import { Button } from "@/components/ui/Button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { Loader2, RefreshCw } from "lucide-react";
import { useRequireAdmin } from "@/hooks/useRequireAdmin";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { useModels } from "./useModels";
import { ModelFilters } from "./components/ModelFilters";
import { ModelList } from "./components/ModelList";
import { MODEL_TYPES, MODEL_TYPE_LABELS } from "@/lib/constants/model-types";
import { ModelAssignment } from "./components/ModelAssignment";

export default function ModelsAdminPage() {
    const { isLoading: isVerifying } = useRequireAdmin();
    const {
        isLoading,
        searchQuery,
        setSearchQuery,
        selectedProvider,
        setSelectedProvider,
        providers,
        fetchModels,
        toggleModel,
        getFilteredModels,
    } = useModels();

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
            <div className="flex flex-col gap-4 md:flex-row md:justify-between md:items-center">
                <h1 className="text-2xl font-bold tracking-tight">模型管理</h1>
                <div className="flex gap-2">
                    <Button variant="outline" onClick={fetchModels}>
                        <RefreshCw className="h-4 w-4 mr-2" />
                        刷新
                    </Button>
                </div>
            </div>

            <Tabs defaultValue="all" className="space-y-4">
                <div className="flex flex-col md:flex-row justify-between items-center gap-4">
                    <TabsList>
                        <TabsTrigger value="all">全部</TabsTrigger>
                        <TabsTrigger value={MODEL_TYPES.IMAGE}>{MODEL_TYPE_LABELS[MODEL_TYPES.IMAGE]}</TabsTrigger>
                        <TabsTrigger value={MODEL_TYPES.VIDEO}>{MODEL_TYPE_LABELS[MODEL_TYPES.VIDEO]}</TabsTrigger>
                        <TabsTrigger value={MODEL_TYPES.TTS}>{MODEL_TYPE_LABELS[MODEL_TYPES.TTS]}</TabsTrigger>
                        <TabsTrigger value={MODEL_TYPES.TEXT}>{MODEL_TYPE_LABELS[MODEL_TYPES.TEXT]}</TabsTrigger>
                        <div className="mx-2 w-[1px] h-4 bg-border/50" />
                        <TabsTrigger value="assignment">功能绑定</TabsTrigger>
                    </TabsList>

                    <ModelFilters
                        searchQuery={searchQuery}
                        setSearchQuery={setSearchQuery}
                        selectedProvider={selectedProvider}
                        setSelectedProvider={setSelectedProvider}
                        providers={providers}
                    />
                </div>

                <TabsContent value="all" className="space-y-4">
                    <ModelList models={getFilteredModels("all")} onToggle={toggleModel} />
                </TabsContent>
                <TabsContent value={MODEL_TYPES.IMAGE} className="space-y-4">
                    <ModelList models={getFilteredModels(MODEL_TYPES.IMAGE)} onToggle={toggleModel} />
                </TabsContent>
                <TabsContent value={MODEL_TYPES.VIDEO} className="space-y-4">
                    <ModelList models={getFilteredModels(MODEL_TYPES.VIDEO)} onToggle={toggleModel} />
                </TabsContent>
                <TabsContent value={MODEL_TYPES.TTS} className="space-y-4">
                    <ModelList models={getFilteredModels(MODEL_TYPES.TTS)} onToggle={toggleModel} />
                </TabsContent>
                <TabsContent value={MODEL_TYPES.TEXT} className="space-y-4">
                    <ModelList models={getFilteredModels(MODEL_TYPES.TEXT)} onToggle={toggleModel} />
                </TabsContent>

                <TabsContent value="assignment" className="space-y-4">
                    <div className="bg-muted/50 p-4 rounded-lg flex items-start gap-3 mb-4 text-sm text-muted-foreground">
                        <div className="p-2 bg-primary/10 rounded-full text-primary mt-0.5">
                            <RefreshCw className="h-4 w-4" />
                        </div>
                        <div>
                            <p className="font-medium text-foreground">功能与模型绑定</p>
                            <p>在此页面配置系统各项 AI 功能具体使用的模型。您可以为每个功能指定特定的模型，或使用默认设置。</p>
                        </div>
                    </div>
                    <ModelAssignment />
                </TabsContent>
            </Tabs>
        </div>
    );
}
