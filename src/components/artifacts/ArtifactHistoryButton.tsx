"use client";

import { useState } from "react";
import { History, Clock } from "lucide-react";
import { Button } from "@/components/ui";
import { ArtifactHistoryDialog } from "./ArtifactHistoryDialog";
import type { ImageArtifactType, VideoArtifactType } from "@prisma/client";
import type { ResourceType } from "@/lib/artifacts/resourceArtifactMap";
import { cn } from "@/lib/infra/utils";

interface ArtifactHistoryButtonProps {
    resourceType: ResourceType;
    resourceId: string;
    artifactType?: ImageArtifactType | VideoArtifactType;
    variant?: "button" | "icon";
    size?: "sm" | "default" | "lg";
    className?: string;
    resourceName?: string; // 用于生成对话框标题
}

export function ArtifactHistoryButton({
    resourceType,
    resourceId,
    artifactType,
    variant = "button",
    size = "default",
    className,
    resourceName,
}: ArtifactHistoryButtonProps) {
    const [open, setOpen] = useState(false);

    const generateTitle = () => {
        if (resourceName) {
            const resourceTypeLabels: Record<ResourceType, string> = {
                character: "角色",
                location: "地点",
                item: "物品",
                panel: "分镜",
                scene: "场景",
                episode: "剧集",
                series: "系列",
            };
            return `${resourceTypeLabels[resourceType]}「${resourceName}」的历史记录`;
        }
        return "历史记录";
    };

    if (variant === "icon") {
        return (
            <>
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        setOpen(true);
                    }}
                    className={cn(
                        "absolute top-2 left-2 h-8 w-8 rounded-full",
                        "bg-black/60 hover:bg-black/80 backdrop-blur-sm",
                        "flex items-center justify-center",
                        "opacity-0 group-hover/image:opacity-100 transition-opacity",
                        "z-20 shadow-lg border border-white/20",
                        "hover:scale-110 transition-transform",
                        className
                    )}
                    title="查看历史"
                >
                    <Clock className="h-4 w-4 text-white" />
                </button>
                <ArtifactHistoryDialog
                    open={open}
                    onOpenChange={setOpen}
                    resourceType={resourceType}
                    resourceId={resourceId}
                    artifactType={artifactType as ImageArtifactType}
                    title={generateTitle()}
                    mediaCategory={
                        artifactType === "VIDEO" || artifactType === "AI_VIDEO"
                            ? "video"
                            : "image"
                    }
                />
            </>
        );
    }

    return (
        <>
            <Button
                type="button"
                variant="outline"
                size={size}
                onClick={() => setOpen(true)}
                className={cn("gap-2", className)}
            >
                <History className="h-4 w-4" />
                查看历史
            </Button>
            <ArtifactHistoryDialog
                open={open}
                onOpenChange={setOpen}
                resourceType={resourceType}
                resourceId={resourceId}
                artifactType={artifactType as ImageArtifactType}
                title={generateTitle()}
                mediaCategory={
                    artifactType === "VIDEO" || artifactType === "AI_VIDEO"
                        ? "video"
                        : "image"
                }
            />
        </>
    );
}
