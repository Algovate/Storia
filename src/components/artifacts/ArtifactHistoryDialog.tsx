"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui";
import { ImageArtifactHistoryViewer, type ResourceType, type ViewMode } from "./ImageArtifactHistoryViewer";
import { VideoArtifactHistoryViewer, type VideoResourceType, type VideoViewMode } from "./VideoArtifactHistoryViewer";
import type { ImageArtifactType, VideoArtifactType } from "@prisma/client";
import {
    hasImageArtifacts,
    hasVideoArtifacts,
    getDefaultImageArtifactType,
    getDefaultVideoArtifactType,
    type ResourceType as ResourceTypeFromMap,
} from "@/lib/artifacts/resourceArtifactMap";

interface ArtifactHistoryDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    resourceType: ResourceType;
    resourceId: string;
    artifactType?: ImageArtifactType | VideoArtifactType;
    title?: string;
    defaultViewMode?: ViewMode | VideoViewMode;
    mediaCategory?: "image" | "video" | "all";
}

export function ArtifactHistoryDialog({
    open,
    onOpenChange,
    resourceType,
    resourceId,
    artifactType,
    title,
    defaultViewMode = "grid",
    mediaCategory = "all",
}: ArtifactHistoryDialogProps) {
    const hasImages = hasImageArtifacts(resourceType as ResourceTypeFromMap) && (mediaCategory === "all" || mediaCategory === "image");
    const hasVideos = hasVideoArtifacts(resourceType as ResourceTypeFromMap) && (mediaCategory === "all" || mediaCategory === "video");

    // 确定初始标签页
    const initialTab = hasImages ? "images" : hasVideos ? "videos" : "images";
    const [currentTab, setCurrentTab] = useState<"images" | "videos">(initialTab);

    // 当对话框打开时重置标签页
    useEffect(() => {
        if (open) {
            const newInitialTab = hasImages ? "images" : hasVideos ? "videos" : "images";
            setCurrentTab(newInitialTab);
        }
    }, [open, hasImages, hasVideos]);

    // 确定默认制品类型
    const defaultImageType = artifactType && typeof artifactType === "string" && !["VIDEO", "AI_VIDEO"].includes(artifactType)
        ? (artifactType as ImageArtifactType)
        : getDefaultImageArtifactType(resourceType as ResourceTypeFromMap);
    const defaultVideoType = artifactType && ["VIDEO", "AI_VIDEO"].includes(artifactType)
        ? (artifactType as VideoArtifactType)
        : getDefaultVideoArtifactType(resourceType as ResourceTypeFromMap);

    // 如果只有一种类型，不显示标签页
    const showTabs = hasImages && hasVideos;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{title || "历史记录"}</DialogTitle>
                </DialogHeader>
                <div className="mt-4">
                    {showTabs ? (
                        <Tabs value={currentTab} onValueChange={(value) => setCurrentTab(value as "images" | "videos")}>
                            <TabsList className="mb-4">
                                {hasImages && <TabsTrigger value="images">图片</TabsTrigger>}
                                {hasVideos && <TabsTrigger value="videos">视频</TabsTrigger>}
                            </TabsList>
                            {hasImages && (
                                <TabsContent value="images">
                                    <ImageArtifactHistoryViewer
                                        resourceType={resourceType}
                                        resourceId={resourceId}
                                        artifactType={defaultImageType}
                                        defaultViewMode={defaultViewMode as ViewMode}
                                    />
                                </TabsContent>
                            )}
                            {hasVideos && (
                                <TabsContent value="videos">
                                    <VideoArtifactHistoryViewer
                                        resourceType={resourceType as VideoResourceType}
                                        resourceId={resourceId}
                                        artifactType={defaultVideoType}
                                        defaultViewMode={(defaultViewMode as VideoViewMode) || "list"}
                                    />
                                </TabsContent>
                            )}
                        </Tabs>
                    ) : hasImages ? (
                        <ImageArtifactHistoryViewer
                            resourceType={resourceType}
                            resourceId={resourceId}
                            artifactType={defaultImageType}
                            defaultViewMode={defaultViewMode as ViewMode}
                        />
                    ) : hasVideos ? (
                        <VideoArtifactHistoryViewer
                            resourceType={resourceType as VideoResourceType}
                            resourceId={resourceId}
                            artifactType={defaultVideoType}
                            defaultViewMode={(defaultViewMode as VideoViewMode) || "list"}
                        />
                    ) : null}
                </div>
            </DialogContent>
        </Dialog>
    );
}
