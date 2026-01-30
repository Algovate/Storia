"use client";

import { Button } from "@/components/ui/Button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { Loader2, RefreshCw } from "lucide-react";
import { useRequireAdmin } from "@/hooks/useRequireAdmin";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { useModels } from "./useModels";
import { ModelFilters } from "./components/ModelFilters";
import { ModelList } from "./components/ModelList";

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
                        <TabsTrigger value="image">图像</TabsTrigger>
                        <TabsTrigger value="video">视频</TabsTrigger>
                        <TabsTrigger value="tts">语音</TabsTrigger>
                        <TabsTrigger value="text">大模型</TabsTrigger>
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
                <TabsContent value="image" className="space-y-4">
                    <ModelList models={getFilteredModels("image")} onToggle={toggleModel} />
                </TabsContent>
                <TabsContent value="video" className="space-y-4">
                    <ModelList models={getFilteredModels("video")} onToggle={toggleModel} />
                </TabsContent>
                <TabsContent value="tts" className="space-y-4">
                    <ModelList models={getFilteredModels("tts")} onToggle={toggleModel} />
                </TabsContent>
                <TabsContent value="text" className="space-y-4">
                    <ModelList models={getFilteredModels("text")} onToggle={toggleModel} />
                </TabsContent>
            </Tabs>
        </div>
    );
}
